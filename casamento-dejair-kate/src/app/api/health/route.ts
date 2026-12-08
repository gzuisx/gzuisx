import { connection } from "next/server";
import { query } from "@/lib/server/db";

/** Verificação simples: o site consegue falar com o banco? Não expõe dados. */
export async function GET() {
  await connection();
  try {
    await query("select 1");
    return Response.json({ ok: true, db: "ok" }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    const code = (err as { code?: string }).code ?? "erro";
    console.error("health: falha no banco", err);
    return Response.json({ ok: false, db: code }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
