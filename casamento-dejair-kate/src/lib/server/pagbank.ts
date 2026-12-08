import "server-only";

/**
 * PagBank (PagSeguro) para presentes no cartão. O token fica só no servidor
 * (PAGBANK_TOKEN na Vercel). A confirmação vem sempre de uma consulta direta
 * à API do PagBank com o nosso token, nunca do navegador nem do corpo do aviso.
 */
const API = process.env.PAGBANK_SANDBOX === "1" ? "https://sandbox.api.pagseguro.com" : "https://api.pagseguro.com";

export const cardEnabled = () => Boolean(process.env.PAGBANK_TOKEN);

/**
 * Com PAGBANK_EMAIL, usa o checkout clássico do PagSeguro (v2), que não exige
 * liberação ("allowlist") da conta. Sem ele, usa o checkout novo (v4).
 */
const legacy = () => Boolean(process.env.PAGBANK_EMAIL);
const WS = process.env.PAGBANK_SANDBOX === "1" ? "https://ws.sandbox.pagseguro.uol.com.br" : "https://ws.pagseguro.uol.com.br";
const PAY_PAGE =
  process.env.PAGBANK_SANDBOX === "1"
    ? "https://sandbox.pagseguro.uol.com.br/v2/checkout/payment.html"
    : "https://pagseguro.uol.com.br/v2/checkout/payment.html";

function creds() {
  return `email=${encodeURIComponent(process.env.PAGBANK_EMAIL ?? "")}&token=${encodeURIComponent(process.env.PAGBANK_TOKEN ?? "")}`;
}

const xmlTag = (xml: string, tag: string) => xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1] ?? null;

async function ws(path: string, init?: RequestInit): Promise<string> {
  const res = await fetch(`${WS}${path}${path.includes("?") ? "&" : "?"}${creds()}`, {
    ...init,
    signal: AbortSignal.timeout(10_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`PagSeguro ${res.status}: ${text.slice(0, 300)}`);
  return text;
}

async function createLegacyCheckout(p: { reference: string; giftId: string; title: string; amount: number; siteUrl: string }) {
  const back = `${p.siteUrl}/?presente=${encodeURIComponent(p.reference)}#presentes`;
  const form = new URLSearchParams({
    currency: "BRL",
    itemId1: p.giftId.slice(0, 100),
    itemDescription1: `Presente: ${p.title}`.slice(0, 100),
    itemAmount1: p.amount.toFixed(2),
    itemQuantity1: "1",
    reference: p.reference,
    redirectURL: back,
    notificationURL: `${p.siteUrl}/api/gifts/pagbank`,
    acceptPaymentMethodGroup: "CREDIT_CARD",
  });
  const xml = await ws("/v2/checkout", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded; charset=UTF-8" },
    body: form.toString(),
  });
  const code = xmlTag(xml, "code");
  if (!code) throw new Error(`PagSeguro sem código de checkout: ${xml.slice(0, 200)}`);
  return `${PAY_PAGE}?code=${encodeURIComponent(code)}`;
}

/** Aviso do checkout clássico: consulta a transação pelo notificationCode. */
export async function getLegacyNotification(notificationCode: string): Promise<CardOrder> {
  const xml = await ws(`/v3/transactions/notifications/${encodeURIComponent(notificationCode)}`);
  const status = Number(xmlTag(xml, "status"));
  const gross = Number(xmlTag(xml, "grossAmount") ?? 0);
  // 3 = paga, 4 = disponível; 6 = devolvida, 7 = cancelada
  return {
    id: `PS_${xmlTag(xml, "code") ?? notificationCode}`,
    reference: xmlTag(xml, "reference"),
    paid: status === 3 || status === 4 ? gross : 0,
    status: status === 3 || status === 4 ? "approved" : status === 6 || status === 7 ? "rejected" : "pending",
  };
}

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
  if (legacy()) return createLegacyCheckout(p);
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
