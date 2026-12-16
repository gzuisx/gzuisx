import "server-only";
import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { serverEnv } from "./env";

declare global {
  var __casamentoPool: Pool | undefined;
}

function createPool() {
  const { databaseUrl } = serverEnv();
  const isLocal = /localhost|127\.0\.0\.1/.test(databaseUrl);
  return new Pool({
    connectionString: databaseUrl,
    // Supabase exige TLS; o certificado do pooler é gerenciado por eles.
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
    max: Number(process.env.DATABASE_POOL_MAX ?? 3),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 8_000,
  });
}

export function pool(): Pool {
  if (!globalThis.__casamentoPool) globalThis.__casamentoPool = createPool();
  return globalThis.__casamentoPool;
}

export type Queryable = Pick<PoolClient, "query">;

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
  client: Queryable = pool(),
): Promise<T[]> {
  const res = await client.query<T>(text, params as unknown[]);
  return res.rows;
}

export async function transaction<T>(fn: (tx: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query("begin");
    const out = await fn(client);
    await client.query("commit");
    return out;
  } catch (err) {
    await client.query("rollback").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
