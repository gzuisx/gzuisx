// Cria (ou redefine a senha de) um acesso ao painel dos noivos.
// Uso: npm run admin:create -- email@exemplo.com
// A senha é pedida no terminal (não fica salva no histórico).
import { randomBytes, scrypt } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import pg from "pg";

const email = (process.argv[2] ?? "").trim().toLowerCase();
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error("Uso: npm run admin:create -- email@exemplo.com");
  process.exit(1);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Defina DATABASE_URL (veja .env.example).");
  process.exit(1);
}

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  const rl = createInterface({ input: stdin, output: stdout });
  password = await rl.question("Senha (mínimo 10 caracteres): ");
  rl.close();
}
if (!password || password.length < 10) {
  console.error("A senha precisa ter pelo menos 10 caracteres.");
  process.exit(1);
}

const N = 2 ** 15;
const salt = randomBytes(16);
const key = await new Promise((res, rej) =>
  scrypt(password.normalize("NFKC"), salt, 64, { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) =>
    e ? rej(e) : res(k),
  ),
);
const hash = `scrypt$${N}$${salt.toString("base64")}$${key.toString("base64")}`;

const local = /localhost|127\.0\.0\.1/.test(url);
const client = new pg.Client({ connectionString: url, ssl: local ? undefined : { rejectUnauthorized: false } });
await client.connect();
await client.query(
  `insert into admin_users (email, password_hash) values ($1, $2)
   on conflict (email) do update set password_hash = excluded.password_hash`,
  [email, hash],
);
await client.end();
console.log(`✔ Acesso pronto para ${email}. Entre em /admin.`);
