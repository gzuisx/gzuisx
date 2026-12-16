import type { NextRequest } from "next/server";
import { z } from "zod";
import { deleteInvite, inviteInputSchema, updateInvite } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/admin-auth";
import { errorJson, handleError, json, readJson } from "@/lib/server/http";

const idSchema = z.string().uuid();

export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/admin/invites/[id]">) {
  try {
    const auth = await requireAdmin(req);
    if ("error" in auth) return auth.error;
    const id = idSchema.safeParse((await ctx.params).id);
    if (!id.success) return errorJson("Convite inválido.", 400, "invalid");
    const parsed = inviteInputSchema.safeParse(await readJson(req));
    if (!parsed.success) return errorJson(parsed.error.issues[0]?.message ?? "Dados inválidos.", 400, "invalid");
    const out = await updateInvite(id.data, parsed.data);
    return out ? json(out) : errorJson("Convite não encontrado.", 404, "not_found");
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/admin/invites/[id]">) {
  try {
    const auth = await requireAdmin(req);
    if ("error" in auth) return auth.error;
    const id = idSchema.safeParse((await ctx.params).id);
    if (!id.success) return errorJson("Convite inválido.", 400, "invalid");
    return (await deleteInvite(id.data)) ? json({ ok: true }) : errorJson("Convite não encontrado.", 404, "not_found");
  } catch (err) {
    return handleError(err);
  }
}
