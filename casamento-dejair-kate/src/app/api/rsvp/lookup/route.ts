import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorJson, handleError, ipKey, json, readJson, sameOrigin, wait } from "@/lib/server/http";
import { currentHits, pruneRateLimits, registerHit } from "@/lib/server/rate-limit";
import { findInviteByName, findInviteByToken } from "@/lib/server/rsvp";
import type { PublicInvite } from "@/lib/types";
import { RSVP_COOKIE, RSVP_SESSION_MINUTES, cookieOptions, signRsvpSession } from "@/lib/server/session";

const WINDOW = 15 * 60; // 15 minutos
const MAX_FAILURES = 8; // tentativas erradas por IP na janela
const MAX_LOOKUPS = 40; // buscas totais por IP na janela

const bodySchema = z.union([
  z.object({ token: z.string().min(1).max(80) }),
  z.object({
    name: z.string().trim().min(2).max(120),
    // Campo-isca invisível: robôs costumam preenchê-lo.
    website: z.string().max(0).optional(),
  }),
]);

export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) return errorJson("Origem não permitida.", 403, "origin");

    const failKey = ipKey(req, "rsvp-fail");
    const allKey = ipKey(req, "rsvp-all");
    const [failures, total] = await Promise.all([currentHits(failKey, WINDOW), registerHit(allKey, WINDOW)]);
    if (failures >= MAX_FAILURES || total > MAX_LOOKUPS) {
      return errorJson(
        "Muitas tentativas seguidas. Por segurança, aguarde 15 minutos e tente de novo — ou fale com os noivos.",
        429,
        "rate_limited",
      );
    }

    const parsed = bodySchema.safeParse(await readJson(req, 4_000));
    if (!parsed.success) {
      return errorJson("Digite seu nome e sobrenome, como estão no convite.", 400, "invalid");
    }

    let found: { id: string; invite: PublicInvite } | null = null;
    let ambiguous = false;
    if ("token" in parsed.data) {
      found = await findInviteByToken(parsed.data.token);
    } else {
      const result = await findInviteByName(parsed.data.name);
      if (result.status === "found") found = result;
      ambiguous = result.status === "ambiguous";
    }

    if (ambiguous) {
      return errorJson(
        "Há mais de um convidado com esse nome. Digite seu nome completo, com o nome do meio, ou fale com os noivos.",
        409,
        "ambiguous",
      );
    }

    if (!found) {
      await registerHit(failKey, WINDOW);
      await wait(350 + Math.random() * 300); // desacelera tentativas automáticas
      return errorJson(
        "Não encontramos esse nome na lista. Digite nome e sobrenome como estão no convite. Se o problema continuar, fale com os noivos.",
        404,
        "not_found",
      );
    }

    void pruneRateLimits();
    const res = json({ invite: found.invite });
    res.cookies.set(RSVP_COOKIE, await signRsvpSession(found.id), cookieOptions(RSVP_SESSION_MINUTES * 60));
    return res;
  } catch (err) {
    return handleError(err);
  }
}
