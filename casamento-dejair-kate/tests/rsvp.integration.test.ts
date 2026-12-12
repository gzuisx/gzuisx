/**
 * Testes de integração contra um Postgres real.
 * Rode com: TEST_DATABASE_URL=postgres://... npm test
 */
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const url = process.env.TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;

process.env.DATABASE_URL = url ?? "postgres://skip";
process.env.SESSION_SECRET = "test-secret-test-secret-test-secret-123";

suite("RSVP com lista fechada (banco real)", async () => {
  const { pool, query } = await import("@/lib/server/db");
  const rsvp = await import("@/lib/server/rsvp");
  const admin = await import("@/lib/server/admin");

  beforeAll(async () => {
    await query(readFileSync("db/schema.sql", "utf8"));
  });
  beforeEach(async () => {
    vi.useRealTimers();
    await query("truncate invites, rate_limits cascade");
  });
  afterAll(async () => {
    await pool().end();
  });

  async function family() {
    const { id } = await admin.createInvite({
      label: "Família Silva",
      category: "Amigos",
      phone: null,
      notes: null,
      guests: [
        { name: "João da Silva", isCompanion: false },
        { name: "Maria da Silva", isCompanion: false },
        { name: "Pedro da Silva", isCompanion: false },
      ],
    });
    const [row] = await query<{ code: string; link_token: string }>("select code, link_token from invites where id = $1", [id]);
    return { id, ...row };
  }

  it("encontra o convite pelo nome e sobrenome de quem foi convidado", async () => {
    const f = await family();
    expect((await rsvp.findInviteByName("joao silva")).status).toBe("found");
    expect((await rsvp.findInviteByName("MARIA DA SILVA")).status).toBe("found");
    expect((await rsvp.findInviteByName("Maria")).status).toBe("not_found");
    expect((await rsvp.findInviteByName("Silva")).status).toBe("found"); // nome da família
    expect((await rsvp.findInviteByName("família silva")).status).toBe("found");
    expect((await rsvp.findInviteByName("Carlos Penetra")).status).toBe("not_found");
    expect((await rsvp.findInviteByName("João Pereira")).status).toBe("not_found");
    expect(await rsvp.findInviteByToken(f.link_token)).not.toBeNull();
    expect(await rsvp.findInviteByToken("x".repeat(24))).toBeNull();
  });

  it("mostra apenas as pessoas do próprio convite", async () => {
    await family();
    await admin.createInvite({ label: "Outro", category: null, phone: null, notes: null, guests: [{ name: "Ana Souza", isCompanion: false }] });
    const found = await rsvp.findInviteByName("Pedro Silva");
    expect(found.status).toBe("found");
    if (found.status !== "found") return;
    const inv = (await rsvp.getPublicInvite(found.id, found.guestId))!;
    expect(inv.guests.map((g) => g.name)).toEqual(["João da Silva", "Maria da Silva", "Pedro da Silva"]);
    expect(JSON.stringify(inv)).not.toContain("Ana Souza");
  });

  it("não abre convite quando o nome é de duas pessoas diferentes", async () => {
    await family();
    await admin.createInvite({ label: "Outro João", category: null, phone: null, notes: null, guests: [{ name: "João Carlos da Silva", isCompanion: false }] });
    const amb = await rsvp.findInviteByName("João Silva");
    expect(amb.status).toBe("choose");
    if (amb.status === "choose") expect(amb.options.map((o) => o.label)).toEqual(["Família Silva", "Outro João"]);
    expect((await rsvp.findInviteByName("João Carlos Silva")).status).toBe("found");
  });

  it("busca pelo nome da família, mesmo com sobrenomes diferentes", async () => {
    await admin.createInvite({
      label: "Família Macárias",
      category: null,
      phone: null,
      notes: null,
      guests: [
        { name: "José Macárias", isCompanion: false },
        { name: "Ana Paula Ribeiro", isCompanion: false },
      ],
    });
    await admin.createInvite({ label: "Macárias (primos)", category: null, phone: null, notes: null, guests: [{ name: "Rui Macárias", isCompanion: false }] });
    const r = await rsvp.findInviteByName("macarias");
    expect(r.status).toBe("choose");
    if (r.status === "choose") {
      expect(r.options).toHaveLength(2);
      expect(r.options.find((o) => o.label === "Família Macárias")!.people).toEqual(["José", "Ana"]);
    }
    const one = await rsvp.findInviteByName("Ribeiro");
    expect(one).toMatchObject({ status: "found", guestId: null });
    expect((await rsvp.findInviteByName("Ana Paula Ribeiro")).status).toBe("found");
    expect((await rsvp.findInviteByName("de")).status).toBe("not_found");
  });

  it("quem entra pelo convite confirma a família toda", async () => {
    const f = await family();
    const found = await rsvp.findInviteByName("Maria Silva");
    if (found.status !== "found") throw new Error("não achou");
    const inv = (await rsvp.getPublicInvite(f.id, found.guestId))!;
    expect(inv.guests.every((g) => g.editable)).toBe(true);
    const [joao, maria, pedro] = inv.guests;

    const out = await rsvp.submitRsvp(f.id, maria.id, [
      { guestId: joao.id, attending: true },
      { guestId: maria.id, attending: true },
      { guestId: pedro.id, attending: false },
    ], "Oba!");
    expect(out).toMatchObject({ attending: ["João da Silva", "Maria da Silva"], declined: ["Pedro da Silva"], firstTime: true });
    const rows = await query<{ status: string; responded_at: Date | null }>("select status, responded_at from guests where invite_id = $1 order by position", [f.id]);
    expect(rows.map((r) => r.status)).toEqual(["attending", "attending", "declined"]);
    expect(rows.every((r) => r.responded_at instanceof Date)).toBe(true);
    const [i] = await query<{ guest_message: string }>("select guest_message from invites where id = $1", [f.id]);
    expect(i.guest_message).toBe("Maria da Silva: Oba!");
  });

  it("código do convite: criado uma vez, depois só confere", async () => {
    const f = await family();
    expect(await rsvp.createOrCheckPin(f.id, "12")).toBe("invalid");
    expect(await rsvp.createOrCheckPin(f.id, "4321")).toBe("created");
    expect(await rsvp.createOrCheckPin(f.id, "9999")).toBe("wrong");
    expect(await rsvp.createOrCheckPin(f.id, "4321")).toBe("ok");
    expect((await rsvp.getInviteAccess(f.id))!.hasPin).toBe(true);
  });

  it("impede responder por pessoa de outro convite ou inexistente", async () => {
    const f = await family();
    const other = await admin.createInvite({ label: "Outro", category: null, phone: null, notes: null, guests: [{ name: "Ana Souza", isCompanion: false }] });
    const [ana] = await query<{ id: string }>("select id from guests where invite_id = $1", [other.id]);
    const [joao] = (await rsvp.findInviteByToken(f.link_token))!.invite.guests;
    const mine = { guestId: joao.id, attending: true };

    await expect(rsvp.submitRsvp(f.id, null, [mine, { guestId: ana.id, attending: true }], undefined)).rejects.toMatchObject({ code: "foreign_guest" });
    await expect(
      rsvp.submitRsvp(f.id, null, [mine, { guestId: "00000000-0000-4000-8000-000000000000", attending: true }], undefined),
    ).rejects.toMatchObject({ code: "foreign_guest" });
    const [{ count }] = await query<{ count: string }>("select count(*) from guests where invite_id = $1", [f.id]);
    expect(Number(count)).toBe(3);
  });

  it("recusa respostas duplicadas, vazias ou com nome trocado", async () => {
    const f = await family();
    const [joao] = (await rsvp.findInviteByToken(f.link_token))!.invite.guests;
    await expect(rsvp.submitRsvp(f.id, null, [joao, joao].map((x) => ({ guestId: x.id, attending: true })), undefined)).rejects.toMatchObject({ code: "duplicate" });
    await expect(rsvp.submitRsvp(f.id, null, [], undefined)).rejects.toMatchObject({ code: "incomplete" });
    await expect(
      rsvp.submitRsvp(f.id, null, [{ guestId: joao.id, attending: true, name: "Fulano Penetra" }], undefined),
    ).rejects.toMatchObject({ code: "rename" });
  });

  it("permite alterar a resposta sem duplicar registros", async () => {
    const f = await family();
    const g = (await rsvp.findInviteByToken(f.link_token))!.invite.guests;
    await rsvp.submitRsvp(f.id, null, g.map((x) => ({ guestId: x.id, attending: true })), undefined);
    const second = await rsvp.submitRsvp(f.id, null, g.map((x) => ({ guestId: x.id, attending: false })), undefined);
    expect(second.firstTime).toBe(false);
    const rows = await query<{ status: string }>("select status from guests where invite_id = $1", [f.id]);
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.status === "declined")).toBe(true);
    const [{ count }] = await query<{ count: string }>("select count(*) from rsvp_events where invite_id = $1", [f.id]);
    expect(Number(count)).toBe(2);
  });

  it("acompanhante: só vaga liberada pelos noivos, com nome obrigatório", async () => {
    const { id } = await admin.createInvite({
      label: "Ana Souza", category: null, phone: null, notes: null,
      guests: [{ name: "Ana Souza", isCompanion: false }, { name: null, isCompanion: true }],
    });
    const [ana, comp] = (await rsvp.getPublicInvite(id, null))!.guests;
    await expect(rsvp.submitRsvp(id, ana.id, [{ guestId: ana.id, attending: true }, { guestId: comp.id, attending: true }], undefined)).rejects.toMatchObject({ code: "companion_name" });
    const ok = await rsvp.submitRsvp(id, ana.id, [{ guestId: ana.id, attending: true }, { guestId: comp.id, attending: true, name: "Bruno Lima" }], undefined);
    expect(ok.attending).toEqual(["Ana Souza", "Bruno Lima"]);
  });

  it("bloqueia alterações depois do prazo", async () => {
    const f = await family();
    const [joao] = (await rsvp.findInviteByToken(f.link_token))!.invite.guests;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-02-11T12:00:00-03:00"));
    await expect(rsvp.submitRsvp(f.id, null, [{ guestId: joao.id, attending: true }], undefined)).rejects.toMatchObject({ code: "deadline" });
    vi.useRealTimers();
  });

  it("importa CSV agrupando famílias e ignora convites repetidos", async () => {
    const csv = readFileSync("docs/modelo-convidados.csv", "utf8");
    const r1 = await admin.importCsv(csv);
    expect(r1).toMatchObject({ created: 2, people: 5, errors: [] });
    const r2 = await admin.importCsv(csv);
    expect(r2.created).toBe(0);
    expect(r2.skipped).toHaveLength(2);
    const list = await admin.listInvites();
    const silva = list.find((i) => i.label === "Família Silva")!;
    expect(silva.guests).toHaveLength(3);
    expect(list.find((i) => i.label === "Ana Souza")!.guests.filter((g) => g.isCompanion)).toHaveLength(1);
  });

  it("exporta CSV para Excel sem permitir fórmulas", async () => {
    await admin.createInvite({ label: "=HYPERLINK(1)", category: null, phone: null, notes: null, guests: [{ name: "Teste", isCompanion: false }] });
    const csv = admin.exportCsv(await admin.listInvites(), "https://exemplo.com");
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain("'=HYPERLINK(1)");
    expect(csv).toContain("https://exemplo.com/#convite=");
  });

  it("limita tentativas repetidas (anti-robô)", async () => {
    const { registerHit, currentHits } = await import("@/lib/server/rate-limit");
    for (let i = 0; i < 5; i++) await registerHit("teste:ip", 900);
    expect(await currentHits("teste:ip", 900)).toBe(5);
  });
});
