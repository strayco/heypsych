/**
 * GET /api/workspace/practices/:id/revisions            the last 20 revisions (numbers and dates)
 * GET /api/workspace/practices/:id/revisions?revision=N  that revision's practice
 */

import { NextRequest } from "next/server";
import { json, requireAccount } from "@/lib/account/session";
import { getRevision, listRevisions } from "@/lib/workspace/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const guard = await requireAccount(request, false);
  if (!guard.ok) return guard.response;
  const { id } = await ctx.params;
  const n = request.nextUrl.searchParams.get("revision");
  if (n !== null) {
    const revision = Number(n);
    if (!Number.isInteger(revision) || revision < 1) return json({ error: "Not found." }, 404);
    const project = await getRevision(guard.account.id, id, revision);
    return project ? json({ revision, project }) : json({ error: "Not found." }, 404);
  }
  const revisions = await listRevisions(guard.account.id, id);
  return revisions ? json({ revisions }) : json({ error: "Not found." }, 404);
}
