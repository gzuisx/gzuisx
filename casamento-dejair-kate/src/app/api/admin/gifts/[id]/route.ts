import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/server/admin-auth";
import { deleteGiftNotice } from "@/lib/server/gifts";
import { errorJson, handleError, json } from "@/lib/server/http";

const idSchema = z.string().uuid();

/** Noivos apagam um aviso de presente (teste ou engano). */
export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/admin/gifts/[id]">) {
  try {
    const auth = await requireAdmin(req);
    if ("error" in auth) return auth.error;
    const id = idSchema.safeParse((await ctx.params).id);
    if (!id.success) return errorJson("Presente inválido.", 400, "invalid");
    return (await deleteGiftNotice(id.data)) ? json({ ok: true }) : errorJson("Presente não encontrado.", 404, "not_found");
  } catch (err) {
    return handleError(err);
  }
}
