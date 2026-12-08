import type { NextRequest } from "next/server";
import { json } from "@/lib/server/http";
import { syncCardPayment } from "@/lib/server/gifts";
import { cardEnabled } from "@/lib/server/mercadopago";

/**
 * Webhook do Mercado Pago. Não confiamos no corpo do aviso: só usamos o id
 * para consultar o pagamento direto na API do Mercado Pago com o nosso token.
 */
export async function POST(req: NextRequest) {
  if (!cardEnabled()) return json({ ok: true });
  const body = (await req.json().catch(() => ({}))) as { type?: string; topic?: string; data?: { id?: string | number } };
  const params = req.nextUrl.searchParams;
  const type = body.type ?? body.topic ?? params.get("type") ?? params.get("topic");
  const id = String(body.data?.id ?? params.get("data.id") ?? params.get("id") ?? "");
  if (type !== "payment" || !/^\d{1,20}$/.test(id)) return json({ ok: true });
  try {
    await syncCardPayment(id);
    return json({ ok: true });
  } catch (err) {
    console.error("[mp webhook]", err);
    return json({ ok: false }, 500); // o Mercado Pago tenta de novo
  }
}
