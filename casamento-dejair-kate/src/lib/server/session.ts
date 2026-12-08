import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { serverEnv } from "./env";

export const ADMIN_COOKIE = "dk_admin";
export const RSVP_COOKIE = "dk_rsvp";
export const ADMIN_SESSION_HOURS = 12;
export const RSVP_SESSION_MINUTES = 30;
/** Liga o aparelho à pessoa que criou o código (desestimula buscar outros nomes). */
export const ME_COOKIE = "dk_eu";
export const ME_DAYS = 180;

function key() {
  return new TextEncoder().encode(serverEnv().sessionSecret);
}

export type AdminClaims = { sub: string; email: string };

export async function signAdminSession(adminId: string, email: string) {
  return new SignJWT({ email, kind: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(adminId)
    .setIssuedAt()
    .setExpirationTime(`${ADMIN_SESSION_HOURS}h`)
    .sign(key());
}

/** Sessão do convidado: o convite e a pessoa que está respondendo (gid). */
export async function signRsvpSession(inviteId: string, guestId: string | null) {
  return new SignJWT({ kind: "rsvp", gid: guestId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(inviteId)
    .setIssuedAt()
    .setExpirationTime(`${RSVP_SESSION_MINUTES}m`)
    .sign(key());
}

async function verify(token: string | undefined, kind: "admin" | "rsvp" | "me") {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    if (payload.kind !== kind || typeof payload.sub !== "string") return null;
    return payload;
  } catch {
    return null;
  }
}

export async function verifyAdminSession(token: string | undefined): Promise<AdminClaims | null> {
  const p = await verify(token, "admin");
  return p ? { sub: p.sub as string, email: String(p.email ?? "") } : null;
}

export async function verifyRsvpSession(
  token: string | undefined,
): Promise<{ inviteId: string; guestId: string | null } | null> {
  const p = await verify(token, "rsvp");
  return p ? { inviteId: p.sub as string, guestId: typeof p.gid === "string" ? p.gid : null } : null;
}

export function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export async function signMe(guestId: string) {
  return new SignJWT({ kind: "me" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(guestId)
    .setIssuedAt()
    .setExpirationTime(`${ME_DAYS}d`)
    .sign(key());
}

export async function verifyMe(token: string | undefined): Promise<string | null> {
  const p = await verify(token, "me");
  return p ? (p.sub as string) : null;
}
