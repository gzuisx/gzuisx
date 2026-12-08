import type { NextRequest } from "next/server";
import { errorJson, json, sameOrigin } from "@/lib/server/http";
import { ME_COOKIE, RSVP_COOKIE, cookieOptions, verifyRsvpSession } from "@/lib/server/session";

/** "Sair": desliga o aparelho da pessoa. Exige a sessão aberta com o código. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return errorJson("Origem não permitida.", 403, "origin");
  const session = await verifyRsvpSession(req.cookies.get(RSVP_COOKIE)?.value);
  if (!session?.guestId) {
    return errorJson("Digite seu código antes de sair.", 401, "session");
  }
  const res = json({ ok: true });
  res.cookies.set(RSVP_COOKIE, "", cookieOptions(0));
  res.cookies.set(ME_COOKIE, "", cookieOptions(0));
  return res;
}
