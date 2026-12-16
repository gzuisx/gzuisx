import type { NextRequest } from "next/server";
import { json } from "@/lib/server/http";
import { syncCardPayment } from "@/lib/server/gifts";
import { cardEnabled } from "@/lib/server/infinitepay";

/**
 * Aviso (webhook) da InfinitePay. O corpo não é assinado, então só usamos os
 * identificadores para perguntar à própria InfinitePay se o pagamento existe.
 */
export async function POST(req: NextRequest) {
  if (!cardEnabled()) return json({ ok: true });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const ref = {
    orderNsu: String(body.order_nsu ?? ""),
    transactionNsu: String(body.transaction_nsu ?? ""),
    slug: String(body.invoice_slug ?? body.slug ?? ""),
  };
  if (!ref.transactionNsu || !ref.slug) return json({ ok: true });
  try {
    await syncCardPayment(ref);
    return json({ ok: true });
  } catch (err) {
    console.error("[infinitepay webhook]", err);
    return json({ ok: false }, 500); // a InfinitePay tenta de novo
  }
}
