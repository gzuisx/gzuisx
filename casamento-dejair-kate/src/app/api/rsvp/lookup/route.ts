import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorJson, handleError, ipKey, json, readJson, sameOrigin, wait } from "@/lib/server/http";
import { currentHits, pruneRateLimits, registerHit } from "@/lib/server/rate-limit";
import { findInviteByName, findInviteByToken, getPublicInvite } from "@/lib/server/rsvp";
import { query } from "@/lib/server/db";
import { ME_COOKIE, RSVP_COOKIE, RSVP_SESSION_MINUTES, cookieOptions, signRsvpSession } from "@/lib/server/session";

const WINDOW = 15 * 60; // 15 minutos
const MAX_FAILURES = 8; // buscas erradas por IP na janela
const MAX_LOOKUPS = 40; // buscas totais por IP na janela

const bodySchema = z.union([
  z.object({ token: z.string().min(1).max(80) }),
  z.object({ inviteId: z.string().uuid() }),
  z.object({
    name: z.string().trim().min(2).max(120),
    // Campo-isca invisível: robôs costumam preenchê-lo.
    website: z.string().max(0).optional(),
  }),
]);

/**
 * Fluxo do convidado (validado no servidor): alguém da família digita o
 * próprio nome (ou abre o link do convite) e confirma todos daquele convite.
 * Só as pessoas do próprio convite aparecem; a lista nunca vai inteira ao navegador.
 */
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) return errorJson("Origem não permitida.", 403, "origin");

    const failKey = ipKey(req, "rsvp-fail");
    const allKey = ipKey(req, "rsvp-all");
    const [failures, total] = await Promise.all([currentHits(failKey, WINDOW), registerHit(allKey, WINDOW)]);
    if (failures >= MAX_FAILURES || total > MAX_LOOKUPS) {
      return errorJson(
        "Muitas tentativas seguidas. Por segurança, aguarde 15 minutos e tente de novo, ou fale com os noivos.",
        429,
        "rate_limited",
      );
    }

    const parsed = bodySchema.safeParse(await readJson(req, 4_000));
    if (!parsed.success) {
      return errorJson("Digite o nome da sua família ou o seu nome e sobrenome.", 400, "invalid");
    }
    const body = parsed.data;

    let inviteId: string | null = null;
    let guestId: string | null = null;
    if ("token" in body) {
      inviteId = (await findInviteByToken(body.token))?.id ?? null;
    } else if ("inviteId" in body) {
      // Escolha na lista de famílias encontradas
      const rows = await query<{ id: string }>(`select id from invites where id = $1`, [body.inviteId]);
      inviteId = rows[0]?.id ?? null;
    } else {
      const result = await findInviteByName(body.name);
      if (result.status === "too_many") {
        return errorJson(
          "Encontramos muitas famílias com esse nome. Digite também o nome de alguém da família, por exemplo \"Maria da Silva\".",
          409,
          "too_many",
        );
      }
      if (result.status === "choose") {
        return json({ step: "choose", options: result.options });
      }
      if (result.status === "found") {
        inviteId = result.id;
        guestId = result.guestId;
      }
    }

    if (!inviteId) {
      await registerHit(failKey, WINDOW);
      await wait(350 + Math.random() * 300); // desacelera tentativas automáticas
      return errorJson(
        "Não encontramos esse nome na lista. Tente o sobrenome da família ou seu nome e sobrenome. Se o problema continuar, fale com os noivos.",
        404,
        "not_found",
      );
    }

    const invite = await getPublicInvite(inviteId, guestId);
    if (!invite) return errorJson("Convite não encontrado.", 404, "not_found");
    void pruneRateLimits();
    const res = json({ step: "ok", created: false, invite });
    res.cookies.set(RSVP_COOKIE, await signRsvpSession(inviteId, guestId), cookieOptions(RSVP_SESSION_MINUTES * 60));
    // Limpa a trava de aparelho usada numa versão anterior.
    if (req.cookies.get(ME_COOKIE)) res.cookies.set(ME_COOKIE, "", cookieOptions(0));
    return res;
  } catch (err) {
    return handleError(err);
  }
}
