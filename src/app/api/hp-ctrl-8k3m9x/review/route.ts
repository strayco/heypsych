/**
 * HeyPsych Admin — intelligence review actions.
 *
 * POST (HTML form) action = approve | correct | reject | validate-override | rollback,
 * id = candidate id, plus note / reason / overrideNote / boardReviewerId /
 * proposedValue (JSON) / overlay (JSON). Admin session required, same-origin
 * only. Publishing invalidates the live tools cache tag. Returns to the queue.
 */

import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { isAdminAuthenticated } from "@/lib/auth/admin-auth";
import { TAG_TOOLS } from "@/lib/live/state";
import { approveCandidate, correctAndApprove, overrideValidate, rejectCandidate, rollbackCandidate } from "@/lib/foundry/review";
import { FoundryError } from "@/lib/foundry/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BODY = 64 * 1024;

function back(request: NextRequest, params: Record<string, string>) {
  const url = new URL("/hp-ctrl-8k3m9x/review", request.url);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v.slice(0, 300));
  return NextResponse.redirect(url, 303);
}

function parseJson(value: FormDataEntryValue | null): unknown {
  if (typeof value !== "string" || value.trim() === "") throw new FoundryError("Expected JSON", 422);
  try {
    return JSON.parse(value);
  } catch {
    throw new FoundryError("That is not valid JSON", 422);
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAdminAuthenticated())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return NextResponse.json({ error: "Cross-site request refused" }, { status: 403 });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return NextResponse.json({ error: "Request too large" }, { status: 413 });

  const form = await request.formData();
  const action = String(form.get("action") ?? "");
  const id = String(form.get("id") ?? "");
  const text = (k: string) => String(form.get(k) ?? "").trim();
  const ctx = { actor: "admin", revalidate: () => revalidateTag(TAG_TOOLS, "max"), writeEvidence: process.env.NODE_ENV !== "production" };

  try {
    switch (action) {
      case "approve":
        await approveCandidate(id, { ...ctx, note: text("note") || undefined, overrideNote: text("overrideNote") || undefined, boardReviewerId: text("boardReviewerId") || undefined });
        break;
      case "correct": {
        const overlay = parseJson(form.get("overlay"));
        if (!overlay || typeof overlay !== "object" || Array.isArray(overlay)) throw new FoundryError("Overlay must be a JSON object", 422);
        await correctAndApprove(
          id,
          { proposedValue: parseJson(form.get("proposedValue")), overlay: overlay as Record<string, unknown>, note: text("note") },
          { ...ctx, overrideNote: text("overrideNote") || undefined, boardReviewerId: text("boardReviewerId") || undefined }
        );
        break;
      }
      case "reject":
        await rejectCandidate(id, { ...ctx, reason: text("reason") });
        break;
      case "validate-override":
        await overrideValidate(id, { ...ctx, note: text("note") });
        break;
      case "rollback":
        await rollbackCandidate(id, ctx);
        break;
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
    return back(request, { done: action, id });
  } catch (error) {
    const message = error instanceof FoundryError ? error.message : "Something went wrong; nothing was published.";
    if (!(error instanceof FoundryError)) console.error("[foundry] review action failed:", error);
    return back(request, { error: message, id });
  }
}
