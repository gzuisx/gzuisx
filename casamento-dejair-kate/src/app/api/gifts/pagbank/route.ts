import type { NextRequest } from "next/server";
import { json } from "@/lib/server/http";
import { syncCardPayment } from "@/lib/server/gifts";
import { cardEnabled } from "@/lib/server/pagbank";

/**
 * Aviso (webhook) do PagBank. Não confiamos no corpo: só usamos o id do
 * pedido para consultá-lo direto na API do PagBank com o nosso token.
 */
export async function POST(req: NextRequest) {
  if (!cardEnabled()) return json({ ok: true });
  const body = (await req.json().catch(() => ({}))) as { id?: string };
  const id = String(body.id ?? "");
  if (!/^ORDE_[A-Za-z0-9-]{8,80}$/.test(id)) return json({ ok: true }); // avisos de checkout etc.
  try {
    await syncCardPayment(id);
    return json({ ok: true });
  } catch (err) {
    console.error("[pagbank webhook]", err);
    return json({ ok: false }, 500); // o PagBank tenta de novo
  }
}
