/**
 * Teste ponta a ponta (servidor + navegador). Pré-requisitos:
 *   1. banco com dados de demonstração:  npm run db:setup -- --demo
 *   2. acesso de teste:                  ADMIN_PASSWORD=senha-teste-123 npm run admin:create -- noivos@example.com
 *   3. site rodando:                     npm run build && npm start   (ou npm run dev)
 * Uso: BASE_URL=http://localhost:3000 npm run test:e2e
 */
import { createRequire } from "node:module";

// Playwright: instale com `npm i -D playwright && npx playwright install chromium`
const { chromium, devices } = createRequire(import.meta.url)("playwright");
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR;
const ADMIN = { email: process.env.E2E_ADMIN_EMAIL ?? "noivos@example.com", password: process.env.E2E_ADMIN_PASSWORD ?? "senha-teste-123" };
let ipSeq = 10;
const freshIp = () => `203.0.113.${ipSeq++}`;
const results = [];

async function check(name, fn) {
  try {
    await fn();
    results.push(["ok", name]);
    console.log(`  ✔ ${name}`);
  } catch (e) {
    results.push(["fail", name]);
    console.log(`  ✘ ${name}\n    ${e.message}`);
  }
}

function api(path, { body, cookie, origin = BASE, method = "POST", ip = freshIp(), headers = {} } = {}) {
  return fetch(BASE + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(origin ? { Origin: origin } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      "X-Forwarded-For": ip,
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
}
const cookieOf = (res) => (res.headers.get("set-cookie") ?? "").split(";")[0];

console.log("\nAPI — confirmação de presença");
let rsvpCookie = "";
let guests = [];
await check("convite inexistente é recusado com mensagem educada", async () => {
  const r = await api("/api/rsvp/lookup", { body: { name: "Penetra da Silva", code: "ZZZZ-ZZZZ" } });
  assert.equal(r.status, 404);
  assert.match((await r.json()).error, /fale com os noivos/);
});
await check("nome que não está no convite é recusado (mesmo com código certo)", async () => {
  const r = await api("/api/rsvp/lookup", { body: { name: "Carlos Penetra", code: "SILVA234" } });
  assert.equal(r.status, 404);
});
await check("nome + código corretos abrem apenas as pessoas do convite", async () => {
  const r = await api("/api/rsvp/lookup", { body: { name: "joao silva", code: "silv-a234" } });
  assert.equal(r.status, 200);
  const data = await r.json();
  guests = data.invite.guests;
  rsvpCookie = cookieOf(r);
  assert.deepEqual(guests.map((g) => g.name), ["João da Silva", "Maria da Silva", "Pedro da Silva"]);
  assert.ok(!JSON.stringify(data).includes("Ana Souza"));
  assert.match(r.headers.get("set-cookie"), /HttpOnly/i);
});
await check("não é possível incluir uma quarta pessoa", async () => {
  const answers = [...guests.map((g) => ({ guestId: g.id, attending: true })), { guestId: "00000000-0000-4000-8000-000000000000", attending: true }];
  const r = await api("/api/rsvp/submit", { body: { answers }, cookie: rsvpCookie });
  assert.equal(r.status, 400);
});
await check("confirmação sem sessão válida é recusada", async () => {
  const r = await api("/api/rsvp/submit", { body: { answers: guests.map((g) => ({ guestId: g.id, attending: true })) } });
  assert.equal(r.status, 401);
});
await check("cookie adulterado é recusado", async () => {
  const r = await api("/api/rsvp/submit", { body: { answers: guests.map((g) => ({ guestId: g.id, attending: true })) }, cookie: rsvpCookie.slice(0, -4) + "AAAA" });
  assert.equal(r.status, 401);
});
await check("requisição vinda de outro site é bloqueada (CSRF)", async () => {
  const r = await api("/api/rsvp/submit", { body: { answers: [] }, cookie: rsvpCookie, origin: "https://site-malicioso.example" });
  assert.equal(r.status, 403);
});
await check("tentativas repetidas são bloqueadas temporariamente", async () => {
  const ip = freshIp();
  let last;
  for (let i = 0; i < 9; i++) last = await api("/api/rsvp/lookup", { body: { name: "Robo", code: `AAAA${1000 + i}` }, ip });
  assert.equal(last.status, 429);
});
await check("campo-isca preenchido por robô é rejeitado", async () => {
  const r = await api("/api/rsvp/lookup", { body: { name: "João", code: "SILVA234", website: "http://spam" } });
  assert.equal(r.status, 400);
});

console.log("\nAPI — painel dos noivos");
let adminCookie = "";
await check("painel exige login", async () => {
  assert.equal((await api("/api/admin/invites", { method: "GET" })).status, 401);
  assert.equal((await api("/api/admin/export", { method: "GET" })).status, 401);
  const page = await fetch(BASE + "/admin", { redirect: "manual" });
  assert.ok([307, 308].includes(page.status));
});
await check("senha errada é recusada", async () => {
  const r = await api("/api/admin/login", { body: { email: ADMIN.email, password: "errada-123456" } });
  assert.equal(r.status, 401);
});
await check("login correto libera o painel", async () => {
  const r = await api("/api/admin/login", { body: ADMIN });
  assert.equal(r.status, 200);
  adminCookie = cookieOf(r);
  const list = await api("/api/admin/invites", { method: "GET", cookie: adminCookie });
  assert.equal(list.status, 200);
  const data = await list.json();
  assert.ok(data.stats.people >= 5);
});
await check("alterações do painel exigem mesma origem", async () => {
  const r = await api("/api/admin/invites", { body: { label: "X", guests: [{ name: "X", isCompanion: false }] }, cookie: adminCookie, origin: "https://site-malicioso.example" });
  assert.equal(r.status, 403);
});

console.log("\nNavegador — fluxo do convidado (iPhone)");
const browser = await chromium.launch();
await check("link individual abre o convite e confirma presença", async () => {
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${BASE}/#convite=demo-silva-0000000000000000`);
  await page.getByText("Olá, Família Silva!").waitFor({ timeout: 15000 });
  assert.ok(!page.url().includes("demo-silva"), "token deve sair da barra de endereço");
  const groups = page.getByRole("radiogroup", { name: /Presença de/ });
  assert.equal(await groups.count(), 3);
  await groups.nth(0).getByText("Vou").click();
  await groups.nth(1).getByText("Vou").click();
  await groups.nth(2).getByText("Não poderei").click();
  await page.getByPlaceholder(/Restrição alimentar/).fill("Mal podemos esperar!");
  if (SHOTS) await page.locator("#confirmar").screenshot({ path: `${SHOTS}/rsvp-form-mobile.png` });
  await page.getByRole("button", { name: /Enviar confirmação|Atualizar resposta/ }).click();
  await page.getByText(/Que alegria, João e Maria!/).waitFor({ timeout: 10000 });
  if (SHOTS) await page.locator("#confirmar").screenshot({ path: `${SHOTS}/rsvp-sucesso-mobile.png` });
  assert.deepEqual(errors, []);
  await ctx.close();
});
await check("convidado não encontrado recebe orientação", async () => {
  const ctx = await browser.newContext({ ...devices["Pixel 7"], extraHTTPHeaders: { "X-Forwarded-For": freshIp() } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/#confirmar`);
  await page.getByLabel("Seu nome completo").fill("Alguém Sem Convite");
  await page.getByLabel("Código do convite").fill("ABCD-EFGH");
  await page.getByRole("button", { name: "Buscar meu convite" }).click();
  await page.getByRole("alert").getByText(/Não encontramos um convite/).waitFor({ timeout: 10000 });
  if (SHOTS) await page.locator("#confirmar").screenshot({ path: `${SHOTS}/rsvp-erro-mobile.png` });
  await ctx.close();
});
await check("página sem rolagem horizontal em celulares e tablet", async () => {
  for (const d of ["iPhone SE", "iPhone 13", "Pixel 7", "iPad Mini"]) {
    const ctx = await browser.newContext({ ...devices[d] });
    const page = await ctx.newPage();
    await page.goto(BASE + "/");
    const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    assert.ok(sw <= iw, `${d}: largura ${sw} > ${iw}`);
    await ctx.close();
  }
});
await check("presente abre o pagamento sem simular pagamento", async () => {
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await ctx.newPage();
  await page.goto(BASE + "/#presentes");
  await page.getByRole("button", { name: /Brinde à nossa história/ }).click();
  await page.getByRole("dialog").getByText("R$ 40,00").waitFor();
  await page.getByText(/não recebe, processa nem registra pagamentos/).waitFor();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/presente-mobile.png` });
  await ctx.close();
});

console.log("\nNavegador — painel dos noivos");
await check("noivos veem a confirmação e criam um convite", async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + "/admin");
  await page.getByLabel("E-mail").fill(ADMIN.email);
  await page.getByLabel("Senha").fill(ADMIN.password);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByText("Pessoas convidadas").waitFor({ timeout: 15000 });
  await page.getByText("“Mal podemos esperar!”").waitFor();
  await page.getByRole("button", { name: "+ Novo convite" }).click();
  await page.getByLabel("Nome do convite").fill("Família Teste E2E");
  await page.getByLabel("Nome da pessoa 1").fill("Carla Teste");
  await page.getByRole("button", { name: "+ Liberar vaga de acompanhante" }).click();
  await page.getByRole("button", { name: "Salvar convite" }).click();
  await page.getByRole("heading", { name: "Família Teste E2E" }).waitFor({ timeout: 10000 });
  await page.getByPlaceholder("Buscar por nome, convite ou código").fill("silva");
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/painel.png`, fullPage: true });
  await ctx.close();
});
await browser.close();

const failed = results.filter(([s]) => s === "fail").length;
console.log(`\n${results.length - failed} de ${results.length} verificações passaram.`);
process.exit(failed ? 1 : 0);
