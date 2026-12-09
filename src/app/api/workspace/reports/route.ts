/**
 * GET /api/workspace/reports — this account's report history: current
 * analyses generated in the workspace and Blueprints bought with the
 * account's email (snapshots, never regenerated).
 */

import { NextRequest } from "next/server";
import { json, requireAccount } from "@/lib/account/session";
import { listWorkspaceReports } from "@/lib/workspace/store";
import { purchasedBlueprints } from "@/lib/workspace/purchases";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const guard = await requireAccount(request, false);
  if (!guard.ok) return guard.response;
  const [analyses, blueprints] = await Promise.all([listWorkspaceReports(guard.account.id), purchasedBlueprints(guard.account.email)]);
  return json({ analyses, blueprints });
}
