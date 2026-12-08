import type { NextRequest } from "next/server";
import { z } from "zod";
import { errorJson, handleError, ipKey, json, readJson, sameOrigin, wait } from "@/lib/server/http";
import { currentHits, pruneRateLimits, registerHit, resetHits } from "@/lib/server/rate-limit";
import {
  createOrCheckPin,
  findInviteByName,
  findInviteByToken,
  getIdentity,
  getPublicInvite,
} from "@/lib/server/rsvp";
import {
  ME_COOKIE,
  ME_DAYS,
  RSVP_COOKIE,
  RSVP_SESSION_MINUTES,
  cookieOptions,
  signMe,
  signRsvpSession,
  verifyMe,
} from "@/lib/server/session";
import { firstName } from "@/lib/text";

const WINDOW = 15 * 60; // 15 minutos
const MAX_FAILURES = 8; // buscas erradas por IP na janela
const MAX_LOOKUPS = 40; // buscas totais por IP na janela
const MAX_PIN_FAILURES = 6; // códigos errados por pessoa na janela

const pin = z.string().trim().max(20).optional();
const bodySchema = z.union([
  z.object({ resume: z.literal(true), pin }),
  z.object({ token: z.string().min(1).max(80), guestId: z.string().uuid().optional(), pin }),
  z.object({
    name: z.string().trim().min(2).max(120),
    pin,
    // Campo-isca invisível: robôs costumam preenchê-lo.
    website: z.string().max(0).optional(),
  }),
]);

/**
 * Fluxo do convidado (tudo validado aqui no servidor):
 *  1. A pessoa se identifica (nome, link do convite + nome, ou o próprio
 *     aparelho, que fica ligado a ela).
 *  2. Na primeira vez cria um código pessoal; nas próximas, digita o código.
 *  3. Só então vê o convite e pode alterar a própria presença.
 * Um aparelho ligado a uma pessoa não consegue buscar outros nomes.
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
      return errorJson("Digite seu nome e sobrenome, como estão no convite.", 400, "invalid");
    }
    const body = parsed.data;
    const meId = await verifyMe(req.cookies.get(ME_COOKIE)?.value);
    const me = meId ? await getIdentity(meId) : null;

    // 1. Quem é a pessoa?
    let guestId: string | null = null;
    if ("resume" in body) {
      if (!me) return errorJson("Nenhuma pessoa ligada a este aparelho.", 404, "no_identity");
      guestId = me.guestId;
    } else {
      if ("token" in body) {
        const found = await findInviteByToken(body.token, body.guestId);
        if (found && !found.guestId) {
          // Link do convite sem nome escolhido: mostra só os nomes para a pessoa tocar no dela.
          if (me && me.inviteId !== found.id) return lockedError(me.name);
          const people = found.invite.guests.filter((g) => !g.isCompanion).map((g) => ({ id: g.id, name: g.name }));
          return json({ step: "pick", label: found.invite.label, people });
        }
        guestId = found?.guestId ?? null;
      } else {
        // Aparelho já ligado a alguém: não deixa ficar buscando outros nomes.
        if (me) return lockedError(me.name);
        const result = await findInviteByName(body.name);
        if (result.status === "ambiguous") {
          return errorJson(
            "Há mais de um convidado com esse nome. Digite seu nome completo, com o nome do meio, ou fale com os noivos.",
            409,
            "ambiguous",
          );
        }
        if (result.status === "found") guestId = result.guestId;
      }
      if (guestId && me && me.guestId !== guestId) return lockedError(me.name);
    }

    if (!guestId) {
      await registerHit(failKey, WINDOW);
      await wait(350 + Math.random() * 300); // desacelera tentativas automáticas
      return errorJson(
        "Não encontramos esse nome na lista. Digite nome e sobrenome como estão no convite. Se o problema continuar, fale com os noivos.",
        404,
        "not_found",
      );
    }

    const who = await getIdentity(guestId);
    if (!who) return errorJson("Convite não encontrado.", 404, "not_found");

    // 2. Código pessoal
    if (!body.pin) {
      return json({ step: who.hasPin ? "enter_pin" : "create_pin", firstName: firstName(who.name) });
    }
    const pinKey = `pin:${who.guestId}`;
    if ((await currentHits(pinKey, WINDOW)) >= MAX_PIN_FAILURES) {
      return errorJson(
        "Código errado muitas vezes. Aguarde 15 minutos ou peça aos noivos para zerar o seu código.",
        429,
        "pin_locked",
      );
    }
    const check = await createOrCheckPin(who.guestId, body.pin);
    if (check === "invalid") {
      return errorJson("O código precisa ter de 4 a 8 números.", 400, "pin_invalid");
    }
    if (check === "wrong") {
      await registerHit(pinKey, WINDOW);
      await wait(350 + Math.random() * 300);
      return errorJson(
        "Código incorreto. Se você esqueceu, peça aos noivos para zerar o seu código.",
        401,
        "pin_wrong",
      );
    }
    await resetHits(pinKey);

    // 3. Acesso liberado só ao próprio convite
    const invite = await getPublicInvite(who.inviteId, who.guestId);
    if (!invite) return errorJson("Convite não encontrado.", 404, "not_found");
    void pruneRateLimits();
    const res = json({ step: "ok", created: check === "created", invite });
    res.cookies.set(RSVP_COOKIE, await signRsvpSession(who.inviteId, who.guestId), cookieOptions(RSVP_SESSION_MINUTES * 60));
    res.cookies.set(ME_COOKIE, await signMe(who.guestId), cookieOptions(ME_DAYS * 86400));
    return res;
  } catch (err) {
    return handleError(err);
  }
}

function lockedError(name: string) {
  return errorJson(
    `Este aparelho está ligado a ${firstName(name)}. Para responder por outra pessoa, entre como ${firstName(name)} e toque em "Sair".`,
    403,
    "locked",
  );
}
