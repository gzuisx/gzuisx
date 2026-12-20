import "server-only";

export class ConfigError extends Error {}

/** Variáveis exclusivas do servidor. Nunca use NEXT_PUBLIC_ para segredos. */
export function serverEnv() {
  const databaseUrl = process.env.DATABASE_URL;
  const sessionSecret = process.env.SESSION_SECRET;
  if (!databaseUrl) throw new ConfigError("DATABASE_URL não configurada");
  if (!sessionSecret || sessionSecret.length < 32)
    throw new ConfigError("SESSION_SECRET ausente ou curta (mínimo 32 caracteres)");
  return { databaseUrl, sessionSecret };
}
