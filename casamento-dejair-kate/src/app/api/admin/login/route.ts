import type { NextRequest } from "next/server";
import { z } from "zod";
import { verifyPassword } from "@/lib/server/crypto";
import { query } from "@/lib/server/db";
import { errorJson, handleError, ipKey, json, readJson, sameOrigin, wait } from "@/lib/server/http";
import { currentHits, registerHit, resetHits } from "@/lib/server/rate-limit";
import { ADMIN_COOKIE, ADMIN_SESSION_HOURS, cookieOptions, signAdminSession } from "@/lib/server/session";

const schema = z.object({ email: z.string().trim().toLowerCase().email().max(200), password: z.string().min(1).max(200) });
const WINDOW = 15 * 60;
const MAX_FAILURES = 6;

// Hash fictício para gastar o mesmo tempo quando o e-mail não existe.
const DUMMY_HASH =
  "scrypt$32768$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) return errorJson("Origem não permitida.", 403, "origin");
    const key = ipKey(req, "admin-fail");
    if ((await currentHits(key, WINDOW)) >= MAX_FAILURES) {
      return errorJson("Muitas tentativas. Aguarde 15 minutos para tentar novamente.", 429, "rate_limited");
    }
    const parsed = schema.safeParse(await readJson(req, 2_000));
    if (!parsed.success) return errorJson("Informe e-mail e senha.", 400, "invalid");

    const [admin] = await query<{ id: string; email: string; password_hash: string }>(
      `select id, email, password_hash from admin_users where email = $1`,
      [parsed.data.email],
    );
    const ok = await verifyPassword(parsed.data.password, admin?.password_hash ?? DUMMY_HASH);
    if (!admin || !ok) {
      await registerHit(key, WINDOW);
      await wait(400);
      return errorJson("E-mail ou senha incorretos.", 401, "invalid_credentials");
    }

    await resetHits(key);
    await query(`update admin_users set last_login_at = now() where id = $1`, [admin.id]);
    const res = json({ ok: true, email: admin.email });
    res.cookies.set(ADMIN_COOKIE, await signAdminSession(admin.id, admin.email), cookieOptions(ADMIN_SESSION_HOURS * 3600));
    return res;
  } catch (err) {
    return handleError(err);
  }
}
