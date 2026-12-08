import { connection, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/server/admin-auth";
import { listGiftNotices } from "@/lib/server/gifts";
import { handleError, json } from "@/lib/server/http";

export async function GET(req: NextRequest) {
  await connection();
  try {
    const auth = await requireAdmin(req);
    if ("error" in auth) return auth.error;
    return json(await listGiftNotices());
  } catch (err) {
    return handleError(err);
  }
}
