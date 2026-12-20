import type { NextRequest } from "next/server";
import { errorJson, handleError, ipKey, json, readJson, sameOrigin } from "@/lib/server/http";
import { registerHit } from "@/lib/server/rate-limit";
import { recordGiftNotice } from "@/lib/server/gifts";
import { giftBodySchema } from "./schema";

const WINDOW = 60 * 60; // 1 hora
const MAX_PER_IP = 12;


/** Convidado avisa que fez o Pix de um presente. */
export async function POST(req: NextRequest) {
  try {
    if (!sameOrigin(req)) return errorJson("Origem não permitida.", 403, "origin");
    if ((await registerHit(ipKey(req, "gift"), WINDOW)) > MAX_PER_IP) {
      return errorJson("Muitos avisos seguidos. Aguarde um pouco e tente de novo.", 429, "rate_limited");
    }
    const parsed = giftBodySchema.safeParse(await readJson(req, 4_000));
    if (!parsed.success) {
      return errorJson("Confira seu nome completo e seu e-mail.", 400, "invalid");
    }
    const { giftId, name, email, message } = parsed.data;
    const result = await recordGiftNotice({ giftId, name, email, message: message || null });
    if (!result) return errorJson("Presente não encontrado.", 404, "not_found");
    return json({ ok: true, thanks: result.thanks, mailed: result.mailed });
  } catch (err) {
    return handleError(err);
  }
}
