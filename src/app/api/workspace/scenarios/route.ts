/**
 * GET  /api/workspace/scenarios[?practiceId=]  this account's scenarios (summaries)
 * POST /api/workspace/scenarios { practiceId, kind, name, project, decision?, catalogVersion? }
 *
 * Saved scenarios and architecture alternatives need professional.workspace.
 */

import { NextRequest } from "next/server";
import { json, readJson, requireAccount } from "@/lib/account/session";
import { ENTITLEMENTS, hasEntitlement } from "@/lib/commerce/entitlements";
import { createScenario, listScenarios } from "@/lib/workspace/store";
import { SCENARIO_MAX_BYTES } from "@/lib/workspace/types";
import { CreateScenarioZ, issuePaths } from "@/lib/workspace/validate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NEEDS_PRO = { error: "Saved scenarios are part of HeyPsych Professional.", entitlement: ENTITLEMENTS.workspace };

export async function GET(request: NextRequest) {
  const guard = await requireAccount(request, false);
  if (!guard.ok) return guard.response;
  const practiceId = request.nextUrl.searchParams.get("practiceId") ?? undefined;
  return json({ scenarios: await listScenarios(guard.account.id, practiceId) });
}

export async function POST(request: NextRequest) {
  const guard = await requireAccount(request, true);
  if (!guard.ok) return guard.response;
  if (!(await hasEntitlement(guard.account.id, ENTITLEMENTS.workspace))) return json(NEEDS_PRO, 403);
  const read = await readJson(request, SCENARIO_MAX_BYTES);
  if (!read.ok) return read.response;
  const parsed = CreateScenarioZ.safeParse(read.body);
  if (!parsed.success) return json({ error: "This scenario couldn't be read.", fields: issuePaths(parsed.error) }, 400);
  const scenario = await createScenario(guard.account.id, {
    practiceId: parsed.data.practiceId,
    kind: parsed.data.kind,
    name: parsed.data.name,
    project: parsed.data.project,
    decision: parsed.data.decision ?? null,
    catalogVersion: parsed.data.catalogVersion ?? null,
  });
  return scenario ? json({ scenario }, 201) : json({ error: "Not found." }, 404);
}
