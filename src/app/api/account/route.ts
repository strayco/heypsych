/**
 * DELETE /api/account { confirmEmail } — delete the account and everything
 * it stores (practices, revisions, scenarios, analyses, sessions, grants).
 * Blueprint orders are kept for accounting; they were never linked to the
 * account. Requires typing the account email.
 */

import { NextRequest } from "next/server";
import { clearedSessionCookie, json, readJson, requireAccount, signedInHintCookie } from "@/lib/account/session";
import { deleteAccount } from "@/lib/account/store";
import { normalizeEmail } from "@/lib/account/tokens";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function DELETE(request: NextRequest) {
  const guard = await requireAccount(request, true);
  if (!guard.ok) return guard.response;
  const read = await readJson(request, 1_000);
  if (!read.ok) return read.response;
  const confirm = normalizeEmail((read.body as { confirmEmail?: unknown })?.confirmEmail);
  if (confirm !== guard.account.email) return json({ error: "Type your account email to confirm." }, 400);
  await deleteAccount(guard.account.id, `account:${guard.account.id}`);
  const response = json({ ok: true });
  response.cookies.set(clearedSessionCookie());
  response.cookies.set(signedInHintCookie(false));
  return response;
}
