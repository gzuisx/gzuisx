import type { NextRequest } from "next/server";
import { z } from "zod";
import { regenerateCodes } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/admin-auth";
import { errorJson, handleError, json } from "@/lib/server/http";

export async function POST(req: NextRequest, ctx: RouteContext<"/api/admin/invites/[id]/regenerate">) {
  try {
    const auth = await requireAdmin(req);
    if ("error" in auth) return auth.error;
    const id = z.string().uuid().safeParse((await ctx.params).id);
    if (!id.success) return errorJson("Convite inválido.", 400, "invalid");
    const out = await regenerateCodes(id.data);
    return out ? json(out) : errorJson("Convite não encontrado.", 404, "not_found");
  } catch (err) {
    return handleError(err);
  }
}
