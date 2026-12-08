import type { NextRequest } from "next/server";
import { errorJson, handleError, ipKey, json, readJson, sameOrigin } from "@/lib/server/http";
import { registerHit } from "@/lib/server/rate-limit";
import { RsvpError, getPublicInvite, rsvpSubmissionSchema, submitRsvp } from "@/lib/server/rsvp";
import { RSVP_COOKIE, RSVP_SESSION_MINUTES, cookieOptions, signRsvpSession, verifyRsvpSession } from "@/lib/server/session";

export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) return errorJson("Origem não permitida.", 403, "origin");

    const session = await verifyRsvpSession(req.cookies.get(RSVP_COOKIE)?.value);
    if (!session || !session.guestId) {
      return errorJson("Sua sessão expirou. Busque seu convite novamente para continuar.", 401, "session");
    }

    if ((await registerHit(ipKey(req, "rsvp-submit"), 15 * 60)) > 30) {
      return errorJson("Muitas tentativas seguidas. Aguarde alguns minutos.", 429, "rate_limited");
    }

    const parsed = rsvpSubmissionSchema.safeParse(await readJson(req, 16_000));
    if (!parsed.success) return errorJson("Resposta inválida. Revise o formulário.", 400, "invalid");

    const result = await submitRsvp(session.inviteId, session.guestId, parsed.data.answers, parsed.data.message);
    const invite = await getPublicInvite(session.inviteId, session.guestId);

    const res = json({ result, invite });
    // Renova a sessão para permitir correções logo em seguida.
    res.cookies.set(RSVP_COOKIE, await signRsvpSession(session.inviteId, session.guestId), cookieOptions(RSVP_SESSION_MINUTES * 60));
    return res;
  } catch (err) {
    if (err instanceof RsvpError) return errorJson(err.message, err.status, err.code);
    return handleError(err);
  }
}
