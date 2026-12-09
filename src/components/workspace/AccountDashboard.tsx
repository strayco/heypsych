"use client";

/**
 * The /account page body: what is saved, what the account includes, and
 * the controls to export or delete it.
 */

import Link from "next/link";
import { useState } from "react";
import { accountApi, billingApi, workspaceApi } from "@/lib/workspace/client";
import type { PracticeSummary, PurchasedBlueprintSummary, ScenarioSummary, WorkspaceReportSummary } from "@/lib/workspace/types";

const ENTITLEMENT_TEXT: Record<string, string> = {
  "account.sync": "One practice saved to your account and available on any device",
  "professional.workspace": "Unlimited practices, saved scenarios and setup alternatives",
  "professional.analysis": "Current analyses of your saved practices, with report history",
};

const KIND_TEXT: Record<ScenarioSummary["kind"], string> = { architecture: "Setup", economics: "Numbers", combined: "Setup and numbers" };

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";
const dollars = (cents: number | null) => (cents === null ? "—" : `$${(cents / 100).toLocaleString("en-US")}`);

export function SignInPanel() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<{ kind: "idle" | "sending" | "sent" | "error"; text?: string; devLink?: string }>({ kind: "idle" });
  if (state.kind === "sent") {
    return (
      <div role="status" className="mt-6 space-y-2">
        <p className="text-[16px] font-medium text-label-primary">Check your email</p>
        <p className="text-[15px] text-label-secondary">{state.text}</p>
        {state.devLink && (
          <a href={state.devLink} className="text-[14px] text-label-primary underline underline-offset-2">
            Open the sign-in link (development only)
          </a>
        )}
      </div>
    );
  }
  return (
    <form
      className="mt-6 space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setState({ kind: "sending" });
        const r = await accountApi.signIn(email, "/account");
        setState(r.ok ? { kind: "sent", text: r.data.message, devLink: r.data.devLink } : { kind: "error", text: r.error });
      }}
    >
      <label htmlFor="signin-email" className="block text-[14px] text-label-secondary">
        Email address
      </label>
      <input
        id="signin-email"
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="w-full rounded-lg border border-separator bg-surface px-3 py-2 text-[16px] text-label-primary"
      />
      <button type="submit" disabled={state.kind === "sending"} className="inline-flex min-h-11 items-center rounded-full bg-label-primary px-5 text-[15px] font-medium text-white disabled:opacity-50">
        {state.kind === "sending" ? "Sending…" : "Email me a sign-in link"}
      </button>
      {state.kind === "error" && <p role="alert" className="text-[14px] text-negative-700">{state.text}</p>}
    </form>
  );
}

interface SubscriptionView {
  status: string;
  interval: "month" | "year" | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  latestInvoiceStatus: string | null;
  hasCustomer: boolean;
}

export function AccountDashboard(props: {
  email: string;
  entitlements: string[];
  practices: PracticeSummary[];
  scenarios: ScenarioSummary[];
  analyses: WorkspaceReportSummary[];
  blueprints: PurchasedBlueprintSummary[];
  subscriptions: SubscriptionView[];
  offer: { name: string; available: boolean; reason: string | null; monthlyCents: number | null; yearlyCents: number | null };
  subscriptionNotice: string | null;
}) {
  const [scenarios, setScenarios] = useState(props.scenarios);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmEmail, setConfirmEmail] = useState("");
  const canAnalyse = props.entitlements.includes("professional.analysis");
  const current = props.subscriptions.find((s) => ["active", "trialing", "past_due"].includes(s.status));
  const practiceName = (id: string) => props.practices.find((p) => p.id === id)?.name ?? "Practice";

  const go = (url: string) => window.location.assign(url);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-separator pb-6">
        <div>
          <p className="text-[13px] text-label-tertiary">Signed in as</p>
          <h1 className="font-display text-[32px] leading-tight tracking-[-0.02em] text-label-primary">{props.email}</h1>
        </div>
        <div className="flex gap-2">
          <Link href="/architect" className="inline-flex min-h-10 items-center rounded-full bg-label-primary px-4 text-[14px] font-medium text-white">
            Open Practice Architect
          </Link>
          <button
            type="button"
            onClick={async () => {
              await accountApi.signOut();
              go("/account");
            }}
            className="inline-flex min-h-10 items-center rounded-full border border-separator bg-surface px-4 text-[14px] font-medium text-label-primary"
          >
            Sign out
          </button>
        </div>
      </header>

      {props.subscriptionNotice === "started" && (
        <p role="status" className="mt-6 rounded-lg bg-fill-quaternary px-3 py-2 text-[14px] text-label-primary">
          Thanks. Your subscription starts as soon as Stripe confirms the payment; this page shows it once confirmed.
        </p>
      )}
      {message && (
        <p role="status" className="mt-6 rounded-lg bg-fill-quaternary px-3 py-2 text-[14px] text-label-primary">
          {message}
        </p>
      )}

      <section aria-labelledby="practices-title" className="mt-10">
        <h2 id="practices-title" className="text-[18px] font-semibold text-label-primary">Saved practices</h2>
        {props.practices.length === 0 ? (
          <p className="mt-2 text-[15px] text-label-secondary">
            Nothing saved yet. Open Practice Architect while signed in and your practice is saved here automatically.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-separator border-y border-separator">
            {props.practices.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium text-label-primary">{p.name}</p>
                  <p className="text-[13px] text-label-tertiary">
                    Saved {day(p.updatedAt)} · revision {p.revision}
                  </p>
                </div>
                {canAnalyse && (
                  <button
                    type="button"
                    disabled={busy === p.id}
                    onClick={async () => {
                      setBusy(p.id);
                      const r = await workspaceApi.generateAnalysis(p.id);
                      setBusy(null);
                      if (r.ok) go(r.data.report.url);
                      else setMessage(r.error);
                    }}
                    className="rounded-full border border-separator bg-surface px-3 py-1.5 text-[13px] font-medium text-label-primary disabled:opacity-50"
                  >
                    {busy === p.id ? "Analysing…" : "Run a current analysis"}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="scenarios-title" className="mt-10">
        <h2 id="scenarios-title" className="text-[18px] font-semibold text-label-primary">Saved scenarios</h2>
        {scenarios.length === 0 ? (
          <p className="mt-2 text-[15px] text-label-secondary">
            {props.entitlements.includes("professional.workspace")
              ? "None yet. Save a setup or a set of numbers from Practice Architect to compare later."
              : "Saving scenarios and setup alternatives is part of HeyPsych Professional."}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-separator border-y border-separator">
            {scenarios.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium text-label-primary">{s.name}</p>
                  <p className="text-[13px] text-label-tertiary">
                    {KIND_TEXT[s.kind]} · {practiceName(s.practiceId)} · saved {day(s.updatedAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm(`Delete the scenario "${s.name}"?`)) return;
                    const r = await workspaceApi.deleteScenario(s.id);
                    if (r.ok) setScenarios((list) => list.filter((x) => x.id !== s.id));
                    else setMessage(r.error);
                  }}
                  className="text-[13px] text-label-secondary hover:text-negative-700"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="reports-title" className="mt-10">
        <h2 id="reports-title" className="text-[18px] font-semibold text-label-primary">Reports</h2>
        {props.analyses.length === 0 && props.blueprints.length === 0 ? (
          <p className="mt-2 text-[15px] text-label-secondary">No reports yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-separator border-y border-separator">
            {props.blueprints.map((b) => (
              <li key={b.orderId} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium text-label-primary">Practice Launch Blueprint</p>
                  <p className="text-[13px] text-label-tertiary">Bought {day(b.paidAt ?? b.createdAt)} · a fixed snapshot of your practice then</p>
                </div>
                {b.reportUrl && (
                  <a href={b.reportUrl} className="text-[14px] font-medium text-label-primary underline underline-offset-2">
                    Open
                  </a>
                )}
              </li>
            ))}
            {props.analyses.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium text-label-primary">Current analysis: {a.practiceName}</p>
                  <p className="text-[13px] text-label-tertiary">
                    Generated {day(a.generatedAt)} with catalog {a.catalogVersion ?? "—"}
                  </p>
                </div>
                <Link href={`/account/reports/${a.id}`} className="text-[14px] font-medium text-label-primary underline underline-offset-2">
                  Open
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="plan-title" className="mt-10">
        <h2 id="plan-title" className="text-[18px] font-semibold text-label-primary">What your account includes</h2>
        <ul className="mt-2 space-y-1 text-[15px] text-label-secondary">
          {props.entitlements.filter((k) => ENTITLEMENT_TEXT[k]).map((k) => (
            <li key={k}>{ENTITLEMENT_TEXT[k]}</li>
          ))}
        </ul>
        <div className="mt-4 border-t border-separator pt-4">
          <p className="font-medium text-label-primary">{props.offer.name}</p>
          {current ? (
            <div className="mt-1 space-y-2 text-[15px] text-label-secondary">
              <p>
                {current.status === "past_due" ? "Payment failed; access continues until " : current.cancelAtPeriodEnd ? "Cancelled; access ends " : "Renews "}
                {day(current.currentPeriodEnd)}
                {current.interval ? ` · billed ${current.interval === "month" ? "monthly" : "yearly"}` : ""}.
              </p>
              {current.hasCustomer && (
                <button
                  type="button"
                  onClick={async () => {
                    const r = await billingApi.portal();
                    if (r.ok) go(r.data.url);
                    else setMessage(r.error);
                  }}
                  className="rounded-full border border-separator bg-surface px-3 py-1.5 text-[13px] font-medium text-label-primary"
                >
                  Manage billing or cancel
                </button>
              )}
            </div>
          ) : props.offer.available ? (
            <div className="mt-2 flex flex-wrap gap-2">
              {(["month", "year"] as const).map((interval) => (
                <button
                  key={interval}
                  type="button"
                  onClick={async () => {
                    const r = await billingApi.checkout(interval);
                    if (r.ok) go(r.data.url);
                    else setMessage(r.error);
                  }}
                  className="rounded-full bg-label-primary px-4 py-2 text-[14px] font-medium text-white"
                >
                  {interval === "month" ? `${dollars(props.offer.monthlyCents)} a month` : `${dollars(props.offer.yearlyCents)} a year`}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-[15px] text-label-secondary">Not offered yet. {props.offer.reason}</p>
          )}
        </div>
      </section>

      <section aria-labelledby="data-title" className="mt-10 border-t border-separator pt-6">
        <h2 id="data-title" className="text-[18px] font-semibold text-label-primary">Your data</h2>
        <p className="mt-1 text-[15px] text-label-secondary">
          Your account holds practice configuration and business assumptions only. Download all of it, or delete the account and everything it stores.
        </p>
        <a href="/api/account/export" className="mt-3 inline-flex min-h-10 items-center rounded-full border border-separator bg-surface px-4 text-[14px] font-medium text-label-primary">
          Download my data (JSON)
        </a>
        <form
          className="mt-6 space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const r = await accountApi.deleteAccount(confirmEmail);
            if (r.ok) go("/account");
            else setMessage(r.error);
          }}
        >
          <label htmlFor="delete-confirm" className="block text-[14px] text-label-secondary">
            To delete your account, type your email. Saved practices, scenarios and analyses are deleted. Purchased Blueprint links keep working.
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id="delete-confirm"
              type="email"
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-separator bg-surface px-3 py-2 text-[15px] text-label-primary"
            />
            <button type="submit" disabled={confirmEmail.trim().toLowerCase() !== props.email} className="rounded-full border border-negative-border px-4 py-2 text-[14px] font-medium text-negative-700 disabled:opacity-40">
              Delete account
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
