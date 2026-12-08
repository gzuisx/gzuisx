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
    expect((await rsvp.findInviteByName("Silva")).status).toBe("not_found");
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
    expect(found.invite.guests.map((g) => g.name)).toEqual(["João da Silva", "Maria da Silva", "Pedro da Silva"]);
    expect(JSON.stringify(found)).not.toContain("Ana Souza");
  });

  it("não abre convite quando o nome é de duas pessoas diferentes", async () => {
    await family();
    await admin.createInvite({ label: "Outro João", category: null, phone: null, notes: null, guests: [{ name: "João Carlos da Silva", isCompanion: false }] });
    expect((await rsvp.findInviteByName("João Silva")).status).toBe("ambiguous");
    expect((await rsvp.findInviteByName("João Carlos Silva")).status).toBe("found");
  });

  it("cada pessoa confirma só o próprio nome; os outros ficam como estão", async () => {
    const f = await family();
    const found = await rsvp.findInviteByName("Maria Silva");
    if (found.status !== "found") throw new Error("não achou");
    const [joao, maria, pedro] = found.invite.guests;
    expect(found.guestId).toBe(maria.id);
    expect(found.invite.guests.map((g) => g.editable)).toEqual([false, true, false]);

    const out = await rsvp.submitRsvp(f.id, maria.id, [{ guestId: maria.id, attending: true }], "Oba!");
    expect(out).toMatchObject({ attending: ["Maria da Silva"], declined: [], firstTime: true });
    const rows = await query<{ status: string; responded_at: Date | null }>("select status, responded_at from guests where invite_id = $1 order by position", [f.id]);
    expect(rows.map((r) => r.status)).toEqual(["pending", "attending", "pending"]);
    expect(rows[1].responded_at).toBeInstanceOf(Date);

    // Maria não pode responder pelo João nem pelo Pedro.
    await expect(rsvp.submitRsvp(f.id, maria.id, [{ guestId: maria.id, attending: true }, { guestId: joao.id, attending: false }], undefined)).rejects.toMatchObject({ code: "not_yours" });
    await expect(rsvp.submitRsvp(f.id, maria.id, [{ guestId: pedro.id, attending: true }], undefined)).rejects.toMatchObject({ code: "not_yours" });

    // João responde depois, por conta própria.
    await rsvp.submitRsvp(f.id, joao.id, [{ guestId: joao.id, attending: false }], undefined);
    const after = await query<{ status: string }>("select status from guests where invite_id = $1 order by position", [f.id]);
    expect(after.map((r) => r.status)).toEqual(["declined", "attending", "pending"]);
    const [inv] = await query<{ guest_message: string }>("select guest_message from invites where id = $1", [f.id]);
    expect(inv.guest_message).toBe("Maria da Silva: Oba!");
  });

  it("impede responder por pessoa de outro convite ou inexistente", async () => {
    const f = await family();
    const other = await admin.createInvite({ label: "Outro", category: null, phone: null, notes: null, guests: [{ name: "Ana Souza", isCompanion: false }] });
    const [ana] = await query<{ id: string }>("select id from guests where invite_id = $1", [other.id]);
    const [joao] = (await rsvp.findInviteByToken(f.link_token))!.invite.guests;
    const mine = { guestId: joao.id, attending: true };

    await expect(rsvp.submitRsvp(f.id, joao.id, [mine, { guestId: ana.id, attending: true }], undefined)).rejects.toMatchObject({ code: "foreign_guest" });
    await expect(
      rsvp.submitRsvp(f.id, joao.id, [mine, { guestId: "00000000-0000-4000-8000-000000000000", attending: true }], undefined),
    ).rejects.toMatchObject({ code: "foreign_guest" });
    // Sessão com pessoa de outro convite não vale.
    await expect(rsvp.submitRsvp(f.id, ana.id, [{ guestId: ana.id, attending: true }], undefined)).rejects.toMatchObject({ code: "not_found" });
    const [{ count }] = await query<{ count: string }>("select count(*) from guests where invite_id = $1", [f.id]);
    expect(Number(count)).toBe(3);
  });

  it("link do convite: pede o nome e só aceita gente do convite", async () => {
    const f = await family();
    const open = (await rsvp.findInviteByToken(f.link_token))!;
    expect(open.guestId).toBeNull();
    expect(open.invite.guests.every((g) => !g.editable)).toBe(true);
    const pedro = open.invite.guests[2];
    const picked = (await rsvp.findInviteByToken(f.link_token, pedro.id))!;
    expect(picked.invite.youId).toBe(pedro.id);
    expect(await rsvp.findInviteByToken(f.link_token, "00000000-0000-4000-8000-000000000000")).toBeNull();
  });

  it("recusa respostas duplicadas, sem a própria pessoa ou com nome trocado", async () => {
    const f = await family();
    const [joao] = (await rsvp.findInviteByToken(f.link_token))!.invite.guests;
    await expect(rsvp.submitRsvp(f.id, joao.id, [joao, joao].map((x) => ({ guestId: x.id, attending: true })), undefined)).rejects.toMatchObject({ code: "duplicate" });
    await expect(rsvp.submitRsvp(f.id, joao.id, [], undefined)).rejects.toMatchObject({ code: "incomplete" });
    await expect(
      rsvp.submitRsvp(f.id, joao.id, [{ guestId: joao.id, attending: true, name: "Fulano Penetra" }], undefined),
    ).rejects.toMatchObject({ code: "rename" });
  });

  it("permite alterar a resposta sem duplicar registros", async () => {
    const f = await family();
    const [joao] = (await rsvp.findInviteByToken(f.link_token))!.invite.guests;
    await rsvp.submitRsvp(f.id, joao.id, [{ guestId: joao.id, attending: true }], undefined);
    const second = await rsvp.submitRsvp(f.id, joao.id, [{ guestId: joao.id, attending: false }], undefined);
    expect(second.firstTime).toBe(false);
    const rows = await query<{ status: string }>("select status from guests where invite_id = $1 order by position", [f.id]);
    expect(rows.map((r) => r.status)).toEqual(["declined", "pending", "pending"]);
    const [{ count }] = await query<{ count: string }>("select count(*) from rsvp_events where invite_id = $1", [f.id]);
    expect(Number(count)).toBe(2);
  });

  it("acompanhante: só vaga liberada pelos noivos, com nome obrigatório", async () => {
    const { id } = await admin.createInvite({
      label: "Ana Souza", category: null, phone: null, notes: null,
      guests: [{ name: "Ana Souza", isCompanion: false }, { name: null, isCompanion: true }],
    });
    const found = await rsvp.findInviteByName("Ana Souza");
    if (found.status !== "found") throw new Error("não achou");
    const [ana, comp] = found.invite.guests;
    expect(comp.editable).toBe(true);
    await expect(rsvp.submitRsvp(id, ana.id, [{ guestId: ana.id, attending: true }, { guestId: comp.id, attending: true }], undefined)).rejects.toMatchObject({ code: "companion_name" });
    const ok = await rsvp.submitRsvp(id, ana.id, [{ guestId: ana.id, attending: true }, { guestId: comp.id, attending: true, name: "Bruno Lima" }], undefined);
    expect(ok.attending).toEqual(["Ana Souza", "Bruno Lima"]);
  });

  it("bloqueia alterações depois do prazo", async () => {
    const f = await family();
    const [joao] = (await rsvp.findInviteByToken(f.link_token))!.invite.guests;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2027-02-11T12:00:00-03:00"));
    await expect(rsvp.submitRsvp(f.id, joao.id, [{ guestId: joao.id, attending: true }], undefined)).rejects.toMatchObject({ code: "deadline" });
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
