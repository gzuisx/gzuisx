import "server-only";

/**
 * Mercado Pago (Checkout Pro) para presentes no cartão. O token fica só no
 * servidor (MP_ACCESS_TOKEN na Vercel). A confirmação vem sempre de uma
 * consulta direta à API do Mercado Pago, nunca do navegador.
 */
const API = "https://api.mercadopago.com";

export const cardEnabled = () => Boolean(process.env.MP_ACCESS_TOKEN);

async function mp<T>(path: string, init?: RequestInit): Promise<T> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error("MP_ACCESS_TOKEN ausente");
  const res = await fetch(API + path, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...init?.headers },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Mercado Pago ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json() as Promise<T>;
}

export async function createPreference(p: {
  reference: string;
  giftId: string;
  title: string;
  amount: number;
  payer: { name: string; email: string };
  siteUrl: string;
  idempotencyKey: string;
}) {
  const back = `${p.siteUrl}/?presente=${encodeURIComponent(p.reference)}#presentes`;
  const pref = await mp<{ id: string; init_point: string }>("/checkout/preferences", {
    method: "POST",
    headers: { "x-idempotency-key": p.idempotencyKey },
    body: JSON.stringify({
      items: [{ id: p.giftId, title: `Presente: ${p.title}`, quantity: 1, unit_price: p.amount, currency_id: "BRL" }],
      payer: { name: p.payer.name, email: p.payer.email },
      external_reference: p.reference,
      notification_url: `${p.siteUrl}/api/gifts/mercadopago`,
      back_urls: { success: back, pending: back, failure: back },
      auto_return: "approved",
      statement_descriptor: "DEJAIR KATE",
      // Só cartão (Pix já tem o próprio caminho; boleto demora dias).
      payment_methods: { excluded_payment_types: [{ id: "ticket" }, { id: "bank_transfer" }, { id: "atm" }] },
    }),
  });
  return pref.init_point;
}

export type MpPayment = {
  id: number;
  status: string; // approved | pending | in_process | rejected | cancelled | refunded ...
  external_reference: string | null;
  transaction_amount: number;
};

export function getPayment(id: string) {
  return mp<MpPayment>(`/v1/payments/${encodeURIComponent(id)}`);
}
