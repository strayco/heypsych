/**
 * POST /api/intelligence/gaps-seen { gapIds: string[] }
 *
 * Counts how often each knowledge gap is shown, so research goes where
 * clinicians actually meet missing information. Stores only daily counts
 * per gap id: no session, IP, user, practice or page data. Same-origin,
 * rate limited, at most 20 ids, each matching the gap id pattern.
 */

import { NextRequest, NextResponse } from "next/server";
import { isGapId } from "@/domains/intelligence/ids";
import { recordGapEncounters } from "@/lib/foundry/store";
import { checkRateLimit, gapSignalRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!origin || !host || new URL(origin).host !== host) return NextResponse.json({ error: "Cross-site request refused" }, { status: 403 });
  if (Number(request.headers.get("content-length") ?? 0) > 8_192) return NextResponse.json({ error: "Too large" }, { status: 413 });
  // The shared API limiter (100/min per IP); counts are one increment per gap per day row.
  const limited = await checkRateLimit(request, gapSignalRateLimit);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected JSON" }, { status: 400 });
  }
  const ids = (body as { gapIds?: unknown })?.gapIds;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 20 || !ids.every(isGapId)) {
    return NextResponse.json({ error: "gapIds must be 1–20 gap ids" }, { status: 400 });
  }
  if (!(process.env.SUPABASE_DB_URL || process.env.DATABASE_URL)) return new NextResponse(null, { status: 204 });
  try {
    await recordGapEncounters([...new Set(ids as string[])]);
  } catch (error) {
    console.error("[intelligence] gap counts not recorded:", error instanceof Error ? error.message : error);
  }
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
