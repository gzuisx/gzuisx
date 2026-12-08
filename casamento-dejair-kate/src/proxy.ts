import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

/**
 * Redirecionamento de conveniência: quem abre /admin sem sessão vai para o
 * login. A autorização de verdade acontece em cada rota /api/admin/*.
 */
export async function proxy(req: NextRequest) {
  const token = req.cookies.get("dk_admin")?.value;
  const secret = process.env.SESSION_SECRET;
  let valid = false;
  if (token && secret) {
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ["HS256"] });
      valid = payload.kind === "admin";
    } catch {
      valid = false;
    }
  }
  const isLogin = req.nextUrl.pathname === "/admin/login";
  if (!valid && !isLogin) return NextResponse.redirect(new URL("/admin/login", req.url));
  if (valid && isLogin) return NextResponse.redirect(new URL("/admin", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/admin", "/admin/:path*"] };
