import "server-only";

/**
 * PagBank (PagSeguro) para presentes no cartão. O token fica só no servidor
 * (PAGBANK_TOKEN na Vercel). A confirmação vem sempre de uma consulta direta
 * à API do PagBank com o nosso token, nunca do navegador nem do corpo do aviso.
 */
const API = process.env.PAGBANK_SANDBOX === "1" ? "https://sandbox.api.pagseguro.com" : "https://api.pagseguro.com";

export const cardEnabled = () => Boolean(process.env.PAGBANK_TOKEN);

async function pb<T>(path: string, init?: RequestInit): Promise<T> {
  const token = process.env.PAGBANK_TOKEN;
  if (!token) throw new Error("PAGBANK_TOKEN ausente");
  const res = await fetch(API + path, {
    ...init,
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json", ...init?.headers },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`PagBank ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json() as Promise<T>;
}

export async function createCheckout(p: {
  reference: string;
  giftId: string;
  title: string;
  amount: number;
  siteUrl: string;
}) {
  const back = `${p.siteUrl}/?presente=${encodeURIComponent(p.reference)}#presentes`;
  const checkout = await pb<{ id: string; links: { rel: string; href: string }[] }>("/checkouts", {
    method: "POST",
    body: JSON.stringify({
      reference_id: p.reference,
      items: [{ reference_id: p.giftId, name: `Presente: ${p.title}`.slice(0, 64), quantity: 1, unit_amount: Math.round(p.amount * 100) }],
      payment_methods: [{ type: "CREDIT_CARD" }],
      soft_descriptor: "DEJAIRKATE",
      redirect_url: back,
      return_url: back,
      notification_urls: [`${p.siteUrl}/api/gifts/pagbank`],
      payment_notification_urls: [`${p.siteUrl}/api/gifts/pagbank`],
    }),
  });
  const pay = checkout.links?.find((l) => l.rel === "PAY")?.href;
  if (!pay) throw new Error("PagBank não devolveu o link de pagamento");
  return pay;
}

export type CardOrder = {
  id: string;
  reference: string | null;
  /** Soma das cobranças pagas, em reais. */
  paid: number;
  status: "approved" | "rejected" | "pending";
};

type PbOrder = {
  id: string;
  reference_id?: string;
  charges?: { status: string; amount?: { value?: number } }[];
};

export async function getOrder(orderId: string): Promise<CardOrder> {
  const o = await pb<PbOrder>(`/orders/${encodeURIComponent(orderId)}`);
  const charges = o.charges ?? [];
  const paid = charges.filter((c) => c.status === "PAID").reduce((s, c) => s + (c.amount?.value ?? 0), 0) / 100;
  const status = paid > 0 ? "approved" : charges.length && charges.every((c) => c.status === "DECLINED" || c.status === "CANCELED") ? "rejected" : "pending";
  return { id: o.id, reference: o.reference_id ?? null, paid, status };
}
