// Cria/atualiza as tabelas no banco apontado por DATABASE_URL.
// Uso: npm run db:setup            (somente estrutura)
//      npm run db:setup -- --demo  (estrutura + convites de demonstração)
import { readFile } from "node:fs/promises";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Defina DATABASE_URL (veja .env.example).");
  process.exit(1);
}
const local = /localhost|127\.0\.0\.1/.test(url);
const client = new pg.Client({ connectionString: url, ssl: local ? undefined : { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
  console.log("✔ Tabelas prontas.");
  if (process.argv.includes("--demo")) {
    await client.query(await readFile(new URL("../db/seed-demo.sql", import.meta.url), "utf8"));
    console.log("✔ Convites de demonstração inseridos (veja db/seed-demo.sql).");
  }
} finally {
  await client.end();
}
