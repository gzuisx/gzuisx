import { connection } from "next/server";
import { query } from "@/lib/server/db";

/** Verificação simples: o site consegue falar com o banco? Não expõe dados. */
export async function GET() {
  await connection();
  try {
    // Lê uma tabela de verdade: também serve de "sinal de vida" diário (cron)
    // para o Supabase gratuito não pausar o banco por inatividade.
    await query("select count(*) from invites");
    return Response.json({ ok: true, db: "ok" }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    const code = (err as { code?: string }).code ?? "erro";
    console.error("health: falha no banco", err);
    return Response.json({ ok: false, db: code }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
