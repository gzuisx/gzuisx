import "server-only";
import { query } from "./db";

/**
 * Limite por janela fixa guardado no Postgres — funciona em ambiente
 * serverless, onde a memória não é compartilhada entre requisições.
 * As chaves contêm apenas hashes (nunca IP em texto).
 */
export async function registerHit(key: string, windowSeconds: number): Promise<number> {
  const rows = await query<{ hits: number }>(
    `insert into rate_limits (key, window_start, hits) values ($1, now(), 1)
     on conflict (key) do update set
       hits = case when rate_limits.window_start < now() - make_interval(secs => $2::int)
                   then 1 else rate_limits.hits + 1 end,
       window_start = case when rate_limits.window_start < now() - make_interval(secs => $2::int)
                   then now() else rate_limits.window_start end
     returning hits`,
    [key, windowSeconds],
  );
  return rows[0]?.hits ?? 1;
}

export async function currentHits(key: string, windowSeconds: number): Promise<number> {
  const rows = await query<{ hits: number }>(
    `select hits from rate_limits where key = $1 and window_start >= now() - make_interval(secs => $2::int)`,
    [key, windowSeconds],
  );
  return rows[0]?.hits ?? 0;
}

export async function resetHits(key: string): Promise<void> {
  await query(`update rate_limits set hits = 0 where key = $1`, [key]);
}

/** Limpeza oportunista de janelas antigas (roda de vez em quando). */
export async function pruneRateLimits(): Promise<void> {
  if (Math.random() > 0.05) return;
  await query(`delete from rate_limits where window_start < now() - interval '1 day'`);
}
