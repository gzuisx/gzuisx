import type { NextRequest } from "next/server";
import { importCsv } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/admin-auth";
import { errorJson, handleError, json } from "@/lib/server/http";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if ("error" in auth) return auth.error;
    const text = await req.text();
    if (text.length > 1_000_000) return errorJson("Arquivo grande demais (máximo 1 MB).", 413, "too_large");
    if (!text.trim()) return errorJson("O arquivo está vazio.", 400, "empty");
    return json(await importCsv(text));
  } catch (err) {
    return handleError(err);
  }
}
