/**
 * POST /api/workspace/practices/:id/analysis — generate a current analysis
 * of a saved practice with today's catalog (needs professional.analysis).
 * Stored in the account's report history with its versions. Purchased
 * Blueprints are separate snapshots and are never regenerated.
 */

import { randomUUID } from "crypto";
import { NextRequest } from "next/server";
import { json, requireAccount } from "@/lib/account/session";
import { audit } from "@/lib/account/store";
import { generateBlueprintDocument } from "@/lib/blueprint/generate";
import { ENTITLEMENTS, hasEntitlement } from "@/lib/commerce/entitlements";
import { getPractice, saveWorkspaceReport } from "@/lib/workspace/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireAccount(request, true);
  if (!guard.ok) return guard.response;
  const accountId = guard.account.id;
  if (!(await hasEntitlement(accountId, ENTITLEMENTS.analysis))) {
    return json({ error: "Current analyses are part of HeyPsych Professional.", entitlement: ENTITLEMENTS.analysis }, 403);
  }
  const practice = await getPractice(accountId, (await ctx.params).id);
  if (!practice) return json({ error: "Not found." }, 404);
  const id = randomUUID();
  try {
    const generated = await generateBlueprintDocument({ project: practice.project }, { id, generatedAt: new Date().toISOString() });
    // Same report format as the Blueprint, titled so it is never mistaken for a purchased one.
    const document = { ...generated, title: "Current practice analysis" };
    await saveWorkspaceReport({
      id,
      accountId,
      practiceId: practice.id,
      document,
      methodologyVersion: document.versions.methodology,
      catalogVersion: document.versions.catalog,
    });
    await audit(accountId, `account:${accountId}`, "analysis.generated", { reportId: id, practiceId: practice.id, catalog: document.versions.catalog });
    return json({ report: { id, generatedAt: document.generatedAt, catalogVersion: document.versions.catalog, url: `/account/reports/${id}` } }, 201);
  } catch (error) {
    console.error("[workspace] analysis failed:", error instanceof Error ? error.message : error);
    return json({ error: "The analysis couldn't be generated. Nothing was saved; please try again." }, 502);
  }
}
