import type { NextRequest } from "next/server";
import { errorJson, handleError, ipKey, json, readJson, sameOrigin } from "@/lib/server/http";
import { registerHit } from "@/lib/server/rate-limit";
import { startCardGift } from "@/lib/server/gifts";
import { cardEnabled } from "@/lib/server/infinitepay";
import { siteUrlFrom } from "@/lib/server/admin-auth";
import { giftBodySchema } from "../schema";

/** Cria o checkout da InfinitePay para pagar o presente no cartão. */
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) return errorJson("Origem não permitida.", 403, "origin");
    if (!cardEnabled()) return errorJson("Pagamento no cartão ainda não está disponível.", 503, "card_off");
    if ((await registerHit(ipKey(req, "gift-card"), 60 * 60)) > 15) {
      return errorJson("Muitas tentativas seguidas. Aguarde um pouco e tente de novo.", 429, "rate_limited");
    }
    const parsed = giftBodySchema.safeParse(await readJson(req, 4_000));
    if (!parsed.success) return errorJson("Confira seu nome completo e seu e-mail.", 400, "invalid");
    const { giftId, name, email, message } = parsed.data;
    let result;
    try {
      result = await startCardGift({ giftId, name, email, message: message || null }, siteUrlFrom(req));
    } catch (err) {
      console.error("[cartão]", err);
      return errorJson("O pagamento no cartão está indisponível agora. Tente de novo mais tarde ou use o Pix.", 502, "card_unavailable");
    }
    if (!result) return errorJson("Presente não encontrado.", 404, "not_found");
    return json({ url: result.url });
  } catch (err) {
    return handleError(err);
  }
}
