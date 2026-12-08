import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { serverEnv } from "./env";

export const ADMIN_COOKIE = "dk_admin";
export const RSVP_COOKIE = "dk_rsvp";
export const ADMIN_SESSION_HOURS = 12;
export const RSVP_SESSION_MINUTES = 30;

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

export async function signRsvpSession(inviteId: string) {
  return new SignJWT({ kind: "rsvp" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(inviteId)
    .setIssuedAt()
    .setExpirationTime(`${RSVP_SESSION_MINUTES}m`)
    .sign(key());
}

async function verify(token: string | undefined, kind: "admin" | "rsvp") {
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

export async function verifyRsvpSession(token: string | undefined): Promise<{ inviteId: string } | null> {
  const p = await verify(token, "rsvp");
  return p ? { inviteId: p.sub as string } : null;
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
