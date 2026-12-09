/**
 * GET  /api/workspace/practices            this account's saved practices (summaries)
 * POST /api/workspace/practices { project } import or create a practice
 *
 * Without professional.workspace an account may sync one practice.
 */

import { NextRequest } from "next/server";
import { json, readJson, requireAccount } from "@/lib/account/session";
import { ENTITLEMENTS, FREE_PRACTICE_LIMIT, hasEntitlement } from "@/lib/commerce/entitlements";
import { countPractices, createPractice, listPractices } from "@/lib/workspace/store";
import { PRACTICE_MAX_BYTES } from "@/lib/workspace/types";
import { CreatePracticeZ, issuePaths } from "@/lib/workspace/validate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const guard = await requireAccount(request, false);
  if (!guard.ok) return guard.response;
  return json({ practices: await listPractices(guard.account.id) });
}

export async function POST(request: NextRequest) {
  const guard = await requireAccount(request, true);
  if (!guard.ok) return guard.response;
  const read = await readJson(request, PRACTICE_MAX_BYTES + 1_000);
  if (!read.ok) return read.response;
  const parsed = CreatePracticeZ.safeParse(read.body);
  if (!parsed.success) return json({ error: "This practice couldn't be read.", fields: issuePaths(parsed.error) }, 400);

  const accountId = guard.account.id;
  if (!(await hasEntitlement(accountId, ENTITLEMENTS.workspace)) && (await countPractices(accountId)) >= FREE_PRACTICE_LIMIT) {
    return json({ error: "Your account syncs one practice. More practices are part of HeyPsych Professional.", entitlement: ENTITLEMENTS.workspace }, 403);
  }
  const practice = await createPractice(accountId, parsed.data.project, parsed.data.catalogVersion ?? null);
  return json({ practice }, 201);
}
