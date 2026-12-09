/**
 * GET    /api/workspace/scenarios/:id  the saved scenario
 * PATCH  /api/workspace/scenarios/:id  { name?, project?, decision?, catalogVersion? }
 * DELETE /api/workspace/scenarios/:id
 */

import { NextRequest } from "next/server";
import { json, readJson, requireAccount } from "@/lib/account/session";
import { ENTITLEMENTS, hasEntitlement } from "@/lib/commerce/entitlements";
import { deleteScenario, getScenario, updateScenario } from "@/lib/workspace/store";
import { SCENARIO_MAX_BYTES } from "@/lib/workspace/types";
import { issuePaths, UpdateScenarioZ } from "@/lib/workspace/validate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };
const NOT_FOUND = { error: "Not found." };

export async function GET(request: NextRequest, ctx: Ctx) {
  const guard = await requireAccount(request, false);
  if (!guard.ok) return guard.response;
  const scenario = await getScenario(guard.account.id, (await ctx.params).id);
  return scenario ? json({ scenario }) : json(NOT_FOUND, 404);
}

export async function PATCH(request: NextRequest, ctx: Ctx) {
  const guard = await requireAccount(request, true);
  if (!guard.ok) return guard.response;
  if (!(await hasEntitlement(guard.account.id, ENTITLEMENTS.workspace))) {
    return json({ error: "Saved scenarios are part of HeyPsych Professional.", entitlement: ENTITLEMENTS.workspace }, 403);
  }
  const read = await readJson(request, SCENARIO_MAX_BYTES);
  if (!read.ok) return read.response;
  const parsed = UpdateScenarioZ.safeParse(read.body);
  if (!parsed.success) return json({ error: "This change couldn't be read.", fields: issuePaths(parsed.error) }, 400);
  const scenario = await updateScenario(guard.account.id, (await ctx.params).id, parsed.data);
  return scenario ? json({ scenario }) : json(NOT_FOUND, 404);
}

/** Deleting stays allowed after a subscription ends, so nobody is locked out of their own data. */
export async function DELETE(request: NextRequest, ctx: Ctx) {
  const guard = await requireAccount(request, true);
  if (!guard.ok) return guard.response;
  return (await deleteScenario(guard.account.id, (await ctx.params).id)) ? json({ ok: true }) : json(NOT_FOUND, 404);
}
