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

  it("cartão (InfinitePay): só vale depois de conferido, com o valor certo", async () => {
    process.env.INFINITEPAY_HANDLE = "$tios-teste";
    const gift = wedding.gifts.items[5];
    let linkBody: Record<string, unknown> = {};
    let checkBody: Record<string, unknown> = {};
    let answer = { success: true, paid: false, amount: 0, paid_amount: 0 };
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (url.endsWith("/links")) {
        linkBody = JSON.parse(String(init?.body));
        return new Response(JSON.stringify({ url: "https://checkout.infinitepay.example/tios-teste/abc" }));
      }
      checkBody = JSON.parse(String(init?.body));
      return new Response(JSON.stringify(answer));
    });
    try {
      const started = await gifts.startCardGift({ giftId: gift.id, name: "José Souza", email: "jose@example.com", message: null }, "https://site.test");
      const ref = started!.id;
      expect(started!.url).toBe("https://checkout.infinitepay.example/tios-teste/abc");
      expect(linkBody).toMatchObject({
        handle: "tios-teste",
        order_nsu: ref,
        webhook_url: "https://site.test/api/gifts/infinitepay",
        customer: { name: "José Souza", email: "jose@example.com" },
      });
      expect((linkBody.items as { price: number }[])[0].price).toBe(gift.price * 100);

      // Pendente não aparece no painel
      expect((await gifts.listGiftNotices()).items.some((i) => i.id === ref)).toBe(false);
      expect((await gifts.cardGiftStatus(ref))!.status).toBe("pending");

      const pay = { orderNsu: ref, transactionNsu: "TX-1", slug: "abc" };
      // Não pago ainda
      await gifts.syncCardPayment(pay);
      expect(checkBody).toMatchObject({ handle: "tios-teste", order_nsu: ref, transaction_nsu: "TX-1", slug: "abc" });
      expect((await gifts.cardGiftStatus(ref))!.status).toBe("pending");

      // Valor menor que o presente não aprova
      answer = { success: true, paid: true, amount: gift.price * 100 - 1000, paid_amount: gift.price * 100 - 1000 };
      await gifts.syncCardPayment(pay);
      expect((await gifts.cardGiftStatus(ref))!.status).toBe("pending");

      // Pedido de outro presente não aprova este
      expect(await gifts.syncCardPayment({ ...pay, orderNsu: "nao-e-uuid" })).toBeNull();

      answer = { success: true, paid: true, amount: gift.price * 100, paid_amount: gift.price * 100 + 50 };
      await gifts.syncCardPayment(pay);
      await gifts.syncCardPayment(pay); // aviso repetido é seguro
      const st = await gifts.cardGiftStatus(ref);
      expect(st).toMatchObject({ status: "approved", giftName: gift.name });
      expect(st!.thanks).toContain("Kate e Dejair");
      const listed = (await gifts.listGiftNotices()).items.find((i) => i.id === ref);
      expect(listed).toMatchObject({ method: "card", amount: gift.price });
    } finally {
      vi.unstubAllGlobals();
      delete process.env.INFINITEPAY_HANDLE;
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
