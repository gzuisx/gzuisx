import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const url = process.env.TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;

process.env.DATABASE_URL = url ?? "postgres://skip";
process.env.SESSION_SECRET = "test-secret-test-secret-test-secret-123";
delete process.env.BREVO_API_KEY;

suite("Avisos de presente (banco real)", async () => {
  const { pool, query } = await import("@/lib/server/db");
  const gifts = await import("@/lib/server/gifts");
  const { wedding } = await import("@/config/wedding");

  beforeAll(async () => {
    await query(readFileSync("db/schema.sql", "utf8"));
    await query("truncate gift_notices");
  });
  afterAll(async () => {
    await pool().end();
  });

  it("registra com o valor da lista oficial e devolve o agradecimento", async () => {
    const gift = wedding.gifts.items[3];
    const r = await gifts.recordGiftNotice({ giftId: gift.id, name: "Maria da Silva", email: "maria@example.com", message: "Felicidades!" });
    expect(r).not.toBeNull();
    expect(r!.amount).toBe(gift.price);
    expect(r!.thanks).toContain("agradecemos de coração");
    expect(r!.mailed).toBe(false); // sem provedor de e-mail configurado
    const list = await gifts.listGiftNotices();
    expect(list.items).toHaveLength(1);
    expect(list.items[0]).toMatchObject({ giverName: "Maria da Silva", amount: gift.price, message: "Felicidades!", method: "pix" });
    expect(list.total).toBe(gift.price);
  });

  it("cartão: só vale depois que o Mercado Pago aprova, com o valor certo", async () => {
    process.env.MP_ACCESS_TOKEN = "TEST-token";
    const gift = wedding.gifts.items[5];
    let preferenceBody: Record<string, unknown> = {};
    const payments: Record<string, { status: string; amount: number }> = {};
    let ref = "";
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (url.endsWith("/checkout/preferences")) {
        preferenceBody = JSON.parse(String(init?.body));
        return new Response(JSON.stringify({ id: "pref1", init_point: "https://mp.example/checkout" }));
      }
      const id = url.split("/").pop()!;
      const p = payments[id];
      return new Response(JSON.stringify({ id: Number(id), status: p.status, external_reference: ref, transaction_amount: p.amount }));
    });
    try {
      const started = await gifts.startCardGift({ giftId: gift.id, name: "José Souza", email: "jose@example.com", message: null }, "https://site.test");
      ref = started!.id;
      expect(started!.url).toBe("https://mp.example/checkout");
      expect(preferenceBody).toMatchObject({ external_reference: ref, notification_url: "https://site.test/api/gifts/mercadopago" });
      expect((preferenceBody.items as { unit_price: number }[])[0].unit_price).toBe(gift.price);

      // Pendente não aparece no painel
      expect((await gifts.listGiftNotices()).items.some((i) => i.id === ref)).toBe(false);

      // Valor menor que o presente não aprova
      payments["11"] = { status: "approved", amount: gift.price - 10 };
      expect((await gifts.cardGiftStatus(ref, "11"))!.status).toBe("pending");

      payments["12"] = { status: "approved", amount: gift.price };
      const st = await gifts.cardGiftStatus(ref, "12");
      expect(st).toMatchObject({ status: "approved", giftName: gift.name });
      expect(st!.thanks).toContain("Kate e Dejair");
      const listed = (await gifts.listGiftNotices()).items.find((i) => i.id === ref);
      expect(listed).toMatchObject({ method: "card", amount: gift.price });
    } finally {
      vi.unstubAllGlobals();
      delete process.env.MP_ACCESS_TOKEN;
    }
  });

  it("noivos podem excluir um aviso", async () => {
    const gift = wedding.gifts.items[0];
    const r = await gifts.recordGiftNotice({ giftId: gift.id, name: "Teste da Silva", email: "t@example.com", message: null });
    expect(await gifts.deleteGiftNotice(r!.id)).toBe(true);
    expect(await gifts.deleteGiftNotice(r!.id)).toBe(false);
  });

  it("recusa presente que não está na lista", async () => {
    expect(await gifts.recordGiftNotice({ giftId: "nao-existe", name: "A B", email: "a@b.com", message: null })).toBeNull();
  });
});
