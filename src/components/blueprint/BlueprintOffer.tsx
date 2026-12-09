"use client";

/**
 * The Launch Blueprint offer and checkout start.
 *
 * Checkout is a server decision: the API creates the order from this
 * practice snapshot and returns Stripe's hosted payment page. Access is
 * granted only after the server has confirmed payment with Stripe; returning
 * to the success URL is never enough by itself.
 *
 * Bought reports are remembered on this device (`hp:blueprints`) so they are
 * one click away; the emailed link and /blueprint/recover work anywhere.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, FileText, Loader2, Lock } from "lucide-react";
import type { PracticeProject } from "@/domains/architect/schemas/practice-project";
import { trackArchitectEvent } from "@/domains/architect/analytics";
import { BLUEPRINT_CONTENTS } from "@/domains/blueprint/offer";

export interface SavedBlueprint {
  orderId: string;
  token: string;
  practiceName: string;
  createdAt: string;
}

const KEY = "hp:blueprints";

export function readSavedBlueprints(): SavedBlueprint[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(list)) return [];
    return list.filter(
      (x): x is SavedBlueprint =>
        typeof x?.orderId === "string" && typeof x?.token === "string" && /^[0-9a-f-]{36}$/.test(x.orderId)
    );
  } catch {
    return [];
  }
}

export function saveBlueprint(entry: SavedBlueprint) {
  try {
    const list = readSavedBlueprints().filter((x) => x.orderId !== entry.orderId);
    window.localStorage.setItem(KEY, JSON.stringify([entry, ...list].slice(0, 20)));
  } catch {
    // storage unavailable: the emailed link still works
  }
}

export function reportHref(b: Pick<SavedBlueprint, "orderId" | "token">) {
  return `/blueprint/r/${b.orderId}?key=${encodeURIComponent(b.token)}`;
}


type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "unavailable"; message: string }
  | { kind: "error"; message: string };

export function BlueprintOffer({
  project,
  surface,
  compact = false,
}: {
  project: PracticeProject;
  surface: string;
  compact?: boolean;
}) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [saved, setSaved] = useState<SavedBlueprint[]>([]);
  useEffect(() => setSaved(readSavedBlueprints()), []);

  async function start() {
    setState({ kind: "loading" });
    trackArchitectEvent("blueprint_checkout_start", { source: surface });
    try {
      const res = await fetch("/api/blueprint/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ project }),
      });
      const body = (await res.json().catch(() => ({}))) as { url?: string; orderId?: string; token?: string; error?: string };
      if (res.status === 503) {
        trackArchitectEvent("blueprint_checkout_unavailable", { source: surface });
        setState({ kind: "unavailable", message: "Checkout is not open yet. Your practice is saved here, so you can come back to it." });
        return;
      }
      if (!res.ok || !body.url || !body.orderId || !body.token) {
        setState({ kind: "error", message: body.error ?? "Checkout could not start. Nothing was charged; please try again." });
        return;
      }
      saveBlueprint({ orderId: body.orderId, token: body.token, practiceName: project.name, createdAt: new Date().toISOString() });
      window.location.assign(body.url);
    } catch {
      setState({ kind: "error", message: "Checkout could not start. Nothing was charged; please check your connection and try again." });
    }
  }

  return (
    <section aria-labelledby="blueprint-offer-title" className="rounded-2xl border border-separator bg-surface p-5 shadow-card-1">
      <div className="flex items-start gap-3">
        <span aria-hidden className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-tint text-accent">
          <FileText className="h-4.5 w-4.5" />
        </span>
        <div className="min-w-0">
          <h2 id="blueprint-offer-title" className="text-[17px] font-semibold text-label-primary">
            Practice Launch Blueprint
          </h2>
          <p className="mt-0.5 text-[14px] text-label-secondary">
            Everything above, worked into one professional report you keep. <strong className="text-label-primary">$49, one time.</strong> No subscription.
          </p>
        </div>
      </div>
      {!compact && (
        <ul className="mt-4 space-y-1.5 text-[14px] text-label-secondary">
          {BLUEPRINT_CONTENTS.map((c) => (
            <li key={c} className="flex gap-2">
              <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-label-tertiary" />
              {c}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={start}
          disabled={state.kind === "loading"}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-label-primary px-5 text-[15px] font-medium text-white transition-colors hover:bg-accent disabled:opacity-50"
        >
          {state.kind === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
          Get my Blueprint · $49
        </button>
        <Link href="/blueprint#sample" className="inline-flex items-center gap-1 text-[14px] font-medium text-label-primary underline underline-offset-2">
          See a sample report <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <p className="mt-3 text-[12px] leading-relaxed text-label-tertiary">
        Secure payment by Stripe. The report is built from this practice as it is now, and you keep access through a private link we also email you.
        Full refund within 14 days if it isn&apos;t useful. Business planning information only: no client information is collected.
      </p>
      {(state.kind === "unavailable" || state.kind === "error") && (
        <p role="alert" className={`mt-3 rounded-lg px-3 py-2 text-[14px] ${state.kind === "error" ? "bg-negative-tint text-negative-700" : "bg-caution-tint text-caution-900"}`}>
          {state.message}
        </p>
      )}
      {saved.length > 0 && (
        <div className="mt-4 border-t border-separator pt-3">
          <p className="text-[13px] font-medium text-label-secondary">Your Blueprints on this device</p>
          <ul className="mt-1.5 space-y-1">
            {saved.map((b) => (
              <li key={b.orderId}>
                <Link href={reportHref(b)} className="text-[14px] text-label-primary underline underline-offset-2">
                  {b.practiceName} · {new Date(b.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
