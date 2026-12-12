import type { NextRequest } from "next/server";
import { errorJson, json, sameOrigin } from "@/lib/server/http";
import { ADMIN_COOKIE, cookieOptions } from "@/lib/server/session";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return errorJson("Origem não permitida.", 403, "origin");
  const res = json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, "", cookieOptions(0));
  return res;
}
