"use client";

/**
 * Account control for the Architect header. Guests can keep working
 * locally or sign in by email to save the practice to an account; signed-in
 * clinicians see where their work is saved.
 */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Cloud, CloudOff, Loader2, User } from "lucide-react";
import { accountApi } from "@/lib/workspace/client";
import type { SyncState } from "@/app/architect/_components/world/usePracticeProject";

const SYNC_TEXT: Record<SyncState, string> = {
  local: "Saved on this device",
  saving: "Saving to your account…",
  saved: "Saved to your account",
  offline: "Offline: saved on this device",
  conflict: "Changed on another device",
};

export function AccountMenu({
  account,
  syncState,
  syncMessage,
  onSignedOut,
}: {
  account: { email: string } | null;
  syncState: SyncState;
  syncMessage?: string | null;
  onSignedOut?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [state, setState] = useState<{ kind: "idle" | "sending" | "sent" | "error"; text?: string; devLink?: string }>({ kind: "idle" });
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => panel.current && !panel.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const icon =
    syncState === "saving" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : syncState === "offline" ? <CloudOff className="h-3.5 w-3.5" /> : account ? <Cloud className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />;

  return (
    <div className="relative" ref={panel}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-fill-quaternary ${
          syncState === "conflict" ? "border-caution-border bg-caution-tint text-caution-900" : "border-separator bg-surface text-label-secondary"
        }`}
      >
        {icon}
        {account ? SYNC_TEXT[syncState] : "Sign in to sync"}
      </button>

      {open && (
        <div role="dialog" aria-label="Account" className="absolute right-0 top-full z-40 mt-2 w-72 rounded-xl border border-separator bg-surface p-4 shadow-card-1">
          {account ? (
            <div className="space-y-3 text-[14px]">
              <div>
                <p className="text-label-tertiary text-[12px]">Signed in as</p>
                <p className="truncate font-medium text-label-primary">{account.email}</p>
              </div>
              <p className="text-label-secondary">{SYNC_TEXT[syncState]}.</p>
              {syncMessage && <p className="text-[13px] text-caution-900">{syncMessage}</p>}
              <div className="flex items-center justify-between gap-2 border-t border-separator pt-3">
                <Link href="/account" className="font-medium text-label-primary underline underline-offset-2">
                  Your account
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await accountApi.signOut();
                    setOpen(false);
                    onSignedOut?.();
                  }}
                  className="text-label-secondary hover:text-label-primary"
                >
                  Sign out
                </button>
              </div>
            </div>
          ) : state.kind === "sent" ? (
            <div className="space-y-2 text-[14px]">
              <p className="font-medium text-label-primary">Check your email</p>
              <p className="text-label-secondary">{state.text}</p>
              {state.devLink && (
                <a href={state.devLink} className="block text-[13px] text-label-primary underline underline-offset-2">
                  Open the sign-in link (development only)
                </a>
              )}
            </div>
          ) : (
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                setState({ kind: "sending" });
                const r = await accountApi.signIn(email, window.location.pathname + window.location.search);
                setState(r.ok ? { kind: "sent", text: r.data.message, devLink: r.data.devLink } : { kind: "error", text: r.error });
              }}
            >
              <p className="text-[14px] text-label-secondary">
                Save this practice to an account and open it on any device. Business planning information only; no client information.
              </p>
              <label htmlFor="account-email" className="block text-[13px] text-label-secondary">
                Email
              </label>
              <input
                id="account-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-separator bg-surface px-2.5 py-1.5 text-[15px] text-label-primary"
              />
              <button
                type="submit"
                disabled={state.kind === "sending"}
                className="inline-flex min-h-10 w-full items-center justify-center rounded-full bg-label-primary text-[14px] font-medium text-white disabled:opacity-50"
              >
                {state.kind === "sending" ? "Sending…" : "Email me a sign-in link"}
              </button>
              {state.kind === "error" && <p role="alert" className="text-[13px] text-negative-700">{state.text}</p>}
            </form>
          )}
        </div>
      )}
    </div>
  );
}
