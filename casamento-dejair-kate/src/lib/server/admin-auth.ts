import "server-only";
import type { NextRequest } from "next/server";
import { query } from "./db";
import { errorJson, sameOrigin } from "./http";
import { ADMIN_COOKIE, verifyAdminSession } from "./session";

/**
 * Valida a sessão do painel. Toda rota /api/admin/* chama esta função —
 * a checagem no proxy é apenas um redirecionamento de conveniência.
 */
export async function requireAdmin(req: NextRequest) {
  if (req.method !== "GET" && !sameOrigin(req)) {
    return { error: errorJson("Origem não permitida.", 403, "origin") } as const;
  }
  const claims = await verifyAdminSession(req.cookies.get(ADMIN_COOKIE)?.value);
  if (!claims) return { error: errorJson("Faça login para continuar.", 401, "unauthorized") } as const;
  // Confirma que o administrador ainda existe (permite revogar acesso).
  const rows = await query(`select 1 from admin_users where id = $1`, [claims.sub]);
  if (rows.length === 0) return { error: errorJson("Acesso revogado.", 401, "unauthorized") } as const;
  return { admin: claims } as const;
}

export function siteUrlFrom(req: NextRequest) {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? req.nextUrl.origin).replace(/\/$/, "");
}
