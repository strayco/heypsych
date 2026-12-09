/**
 * GET    /api/workspace/practices/:id                         the saved practice
 * PUT    /api/workspace/practices/:id { project, baseRevision } save a new revision
 * DELETE /api/workspace/practices/:id                         delete it (and its scenarios)
 *
 * A stale baseRevision answers 409 with the server's version; nothing is
 * overwritten silently. Another account's practice answers 404.
 */

import { NextRequest } from "next/server";
import { json, readJson, requireAccount } from "@/lib/account/session";
import { deletePractice, getPractice, updatePractice } from "@/lib/workspace/store";
import { PRACTICE_MAX_BYTES } from "@/lib/workspace/types";
import { issuePaths, UpdatePracticeZ } from "@/lib/workspace/validate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Ctx = { params: Promise<{ id: string }> };
const NOT_FOUND = { error: "Not found." };

export async function GET(request: NextRequest, ctx: Ctx) {
  const guard = await requireAccount(request, false);
  if (!guard.ok) return guard.response;
  const practice = await getPractice(guard.account.id, (await ctx.params).id);
  return practice ? json({ practice }) : json(NOT_FOUND, 404);
}

export async function PUT(request: NextRequest, ctx: Ctx) {
  const guard = await requireAccount(request, true);
  if (!guard.ok) return guard.response;
  const read = await readJson(request, PRACTICE_MAX_BYTES + 1_000);
  if (!read.ok) return read.response;
  const parsed = UpdatePracticeZ.safeParse(read.body);
  if (!parsed.success) return json({ error: "This practice couldn't be read.", fields: issuePaths(parsed.error) }, 400);
  const result = await updatePractice(
    guard.account.id,
    (await ctx.params).id,
    parsed.data.project,
    parsed.data.baseRevision,
    parsed.data.catalogVersion ?? null
  );
  if (result.kind === "not-found") return json(NOT_FOUND, 404);
  if (result.kind === "conflict") {
    return json({ error: "This practice changed on another device.", conflict: { serverProject: result.server.project, serverRevision: result.server.revision } }, 409);
  }
  return json({ practice: result.practice });
}

export async function DELETE(request: NextRequest, ctx: Ctx) {
  const guard = await requireAccount(request, true);
  if (!guard.ok) return guard.response;
  return (await deletePractice(guard.account.id, (await ctx.params).id)) ? json({ ok: true }) : json(NOT_FOUND, 404);
}
