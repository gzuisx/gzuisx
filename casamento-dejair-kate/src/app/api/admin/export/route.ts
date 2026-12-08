import { connection, type NextRequest } from "next/server";
import { exportCsv, listInvites } from "@/lib/server/admin";
import { requireAdmin, siteUrlFrom } from "@/lib/server/admin-auth";
import { handleError } from "@/lib/server/http";

export async function GET(req: NextRequest) {
  await connection(); // sempre dinâmico: dados privados, nunca pré-renderizados
  try {
    const auth = await requireAdmin(req);
    if ("error" in auth) return auth.error;
    const csv = exportCsv(await listInvites(), siteUrlFrom(req));
    const stamp = new Date().toISOString().slice(0, 10);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="convidados-dejair-kate-${stamp}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleError(err);
  }
}
