import "server-only";

/**
 * InfinitePay (checkout integrado) para presentes no cartão. Só precisa da
 * InfiniteTag da conta (INFINITEPAY_HANDLE). Os avisos (webhook) não têm
 * assinatura, então todo pagamento é confirmado consultando /payment_check.
 */
const API = "https://api.checkout.infinitepay.io";

const handle = () => (process.env.INFINITEPAY_HANDLE ?? "").trim().replace(/^\$/, "");
export const cardEnabled = () => Boolean(handle());

async function call<T>(path: string, body: unknown): Promise<T> {
  const headers: Record<string, string> = { "content-type": "application/json", accept: "application/json" };
  if (process.env.INFINITEPAY_API_KEY) headers["x-api-key"] = process.env.INFINITEPAY_API_KEY;
  const res = await fetch(API + path, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`InfinitePay ${res.status}: ${text.slice(0, 300)}`);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`InfinitePay devolveu algo que não é JSON: ${text.slice(0, 200)}`);
  }
}

/** Acha o link de pagamento na resposta (o nome do campo não é documentado). */
function findUrl(v: unknown, depth = 0): string | null {
  if (depth > 3 || !v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  for (const k of ["url", "link", "checkout_url", "payment_url", "invoice_url"]) {
    if (typeof o[k] === "string" && /^https:\/\//.test(o[k] as string)) return o[k] as string;
  }
  for (const val of Object.values(o)) {
    const found = findUrl(val, depth + 1);
    if (found) return found;
  }
  return null;
}

export async function createCheckout(p: {
  reference: string;
  title: string;
  amount: number;
  siteUrl: string;
  customer: { name: string; email: string };
}) {
  const res = await call<unknown>("/links", {
    handle: handle(),
    items: [{ description: `Presente: ${p.title}`.slice(0, 100), price: Math.round(p.amount * 100), quantity: 1 }],
    order_nsu: p.reference,
    redirect_url: `${p.siteUrl}/?presente=${encodeURIComponent(p.reference)}#presentes`,
    webhook_url: `${p.siteUrl}/api/gifts/infinitepay`,
    customer: { name: p.customer.name, email: p.customer.email },
  });
  const url = findUrl(res);
  if (!url) throw new Error(`InfinitePay não devolveu o link: ${JSON.stringify(res).slice(0, 300)}`);
  return url;
}

export type PaymentRef = { orderNsu: string; transactionNsu: string; slug: string };

/** Pergunta à InfinitePay se o pagamento foi feito. Valores em centavos. */
export async function checkPayment(ref: PaymentRef) {
  const r = await call<{ success?: boolean; paid?: boolean; amount?: number; paid_amount?: number }>("/payment_check", {
    handle: handle(),
    order_nsu: ref.orderNsu,
    transaction_nsu: ref.transactionNsu,
    slug: ref.slug,
  });
  return {
    paid: r.success === true && r.paid === true,
    cents: Math.max(Number(r.amount ?? 0), Number(r.paid_amount ?? 0)),
  };
}
