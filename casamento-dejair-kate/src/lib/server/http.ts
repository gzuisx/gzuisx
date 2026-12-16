import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ConfigError, serverEnv } from "./env";
import { hashIdentifier } from "./crypto";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function errorJson(message: string, status: number, code?: string) {
  return json({ error: message, code }, status);
}

export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "unknown").trim();
}

export function ipKey(req: NextRequest, scope: string): string {
  return `${scope}:${hashIdentifier(clientIp(req), serverEnv().sessionSecret)}`;
}

/** Bloqueia requisições vindas de outros sites (CSRF) em rotas que alteram dados. */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") === "same-origin";
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function readJson<T = unknown>(req: NextRequest, maxBytes = 64_000): Promise<T | null> {
  const text = await req.text();
  if (text.length > maxBytes) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export function handleError(err: unknown) {
  if (err instanceof ConfigError) {
    console.error("[config]", err.message);
    return errorJson("O site ainda não foi configurado corretamente. Avise os noivos.", 503, "config");
  }
  console.error(err);
  return errorJson("Algo deu errado do nosso lado. Tente novamente em instantes.", 500, "internal");
}

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
