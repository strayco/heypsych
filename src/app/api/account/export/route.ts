/** GET /api/account/export — everything stored for this account, as a JSON download. */

import { NextRequest } from "next/server";
import { requireAccount } from "@/lib/account/session";
import { exportAccountData } from "@/lib/workspace/store";
import { purchasedBlueprints } from "@/lib/workspace/purchases";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const guard = await requireAccount(request, false);
  if (!guard.ok) return guard.response;
  const data = await exportAccountData(guard.account.id);
  const body = JSON.stringify({ ...data, purchasedBlueprints: await purchasedBlueprints(guard.account.email) }, null, 2);
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="heypsych-account-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
