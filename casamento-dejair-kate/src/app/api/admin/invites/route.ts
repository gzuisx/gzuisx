import { connection, type NextRequest } from "next/server";
import { computeStats, createInvite, inviteInputSchema, listInvites } from "@/lib/server/admin";
import { requireAdmin, siteUrlFrom } from "@/lib/server/admin-auth";
import { errorJson, handleError, json, readJson } from "@/lib/server/http";

export async function GET(req: NextRequest) {
  await connection(); // sempre dinâmico: dados privados, nunca pré-renderizados
  try {
    const auth = await requireAdmin(req);
    if ("error" in auth) return auth.error;
    const invites = await listInvites();
    return json({ invites, stats: computeStats(invites), siteUrl: siteUrlFrom(req), admin: auth.admin.email });
  } catch (err) {
    return handleError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if ("error" in auth) return auth.error;
    const parsed = inviteInputSchema.safeParse(await readJson(req));
    if (!parsed.success) return errorJson(parsed.error.issues[0]?.message ?? "Dados inválidos.", 400, "invalid");
    return json(await createInvite(parsed.data), 201);
  } catch (err) {
    return handleError(err);
  }
}
