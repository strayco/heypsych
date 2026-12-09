/**
 * POST /api/blueprint/recover — resend report links to the email used at
 * checkout. Always answers 202 with the same body, and does the lookup after
 * the response, so it reveals nothing about who has bought.
 */

import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import { processRecoveryRequest, RECOVERY_RESPONSE } from "@/lib/commerce/reports";
import { checkRateLimit, recoveryRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BodyZ = z.object({ email: z.string().trim().toLowerCase().email().max(254) });

export async function POST(request: NextRequest) {
  const limited = await checkRateLimit(request, recoveryRateLimit);
  if (limited) return limited;

  let body: unknown = null;
  try {
    const raw = await request.text();
    if (raw.length <= 2_000) body = JSON.parse(raw);
  } catch {
    // treated as invalid below
  }
  const parsed = BodyZ.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter the email address you used at checkout." }, { status: 400 });
  }

  after(async () => {
    try {
      await processRecoveryRequest(parsed.data.email);
    } catch (error) {
      console.error("[commerce] recovery failed:", error instanceof Error ? error.message : error);
    }
  });
  return NextResponse.json(RECOVERY_RESPONSE, { status: 202, headers: { "Cache-Control": "no-store" } });
}
