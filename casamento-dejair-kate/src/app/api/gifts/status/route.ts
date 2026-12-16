import { connection, type NextRequest } from "next/server";
import { errorJson, handleError, json } from "@/lib/server/http";
import { cardGiftStatus, syncCardPayment } from "@/lib/server/gifts";

/**
 * Volta do checkout: diz se o pagamento no cartão foi aprovado. Se a
 * InfinitePay mandou slug e transaction_nsu na volta, confere na hora.
 */
export async function GET(req: NextRequest) {
  await connection();
  try {
    const p = req.nextUrl.searchParams;
    const ref = p.get("ref") ?? "";
    const slug = p.get("slug") ?? "";
    const transactionNsu = p.get("transaction_nsu") ?? "";
    if (slug && transactionNsu && slug.length < 120 && transactionNsu.length < 120) {
      await syncCardPayment({ orderNsu: ref, transactionNsu, slug }).catch((err) => console.error("[cartão volta]", err));
    }
    const status = await cardGiftStatus(ref);
    if (!status) return errorJson("Presente não encontrado.", 404, "not_found");
    return json(status);
  } catch (err) {
    return handleError(err);
  }
}
