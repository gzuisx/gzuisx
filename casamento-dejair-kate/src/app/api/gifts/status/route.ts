import { connection, type NextRequest } from "next/server";
import { errorJson, handleError, json } from "@/lib/server/http";
import { cardGiftStatus } from "@/lib/server/gifts";

/** Volta do checkout: diz se o pagamento no cartão foi aprovado. */
export async function GET(req: NextRequest) {
  await connection();
  try {
    const ref = req.nextUrl.searchParams.get("ref") ?? "";
    const status = await cardGiftStatus(ref);
    if (!status) return errorJson("Presente não encontrado.", 404, "not_found");
    return json(status);
  } catch (err) {
    return handleError(err);
  }
}
