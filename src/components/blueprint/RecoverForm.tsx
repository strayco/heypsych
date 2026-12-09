"use client";

import { useState } from "react";

export function RecoverForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  return (
    <form
      className="mt-6 space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setState("sending");
        try {
          const res = await fetch("/api/blueprint/recover", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ email }),
          });
          setState(res.ok || res.status === 202 ? "sent" : "error");
        } catch {
          setState("error");
        }
      }}
    >
      <label htmlFor="recover-email" className="block text-[14px] text-label-secondary">
        Email address
      </label>
      <input
        id="recover-email"
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="w-full rounded-lg border border-separator bg-surface px-3 py-2 text-[16px] text-label-primary"
      />
      <button
        type="submit"
        disabled={state === "sending"}
        className="inline-flex min-h-11 items-center rounded-full bg-label-primary px-5 text-[15px] font-medium text-white disabled:opacity-50"
      >
        {state === "sending" ? "Sending…" : "Send my link"}
      </button>
      <p aria-live="polite" className="text-[14px] text-label-secondary">
        {state === "sent" && "If that email matches a purchase, the link is on its way. Check your spam folder if it doesn't arrive in a few minutes."}
        {state === "error" && "Something went wrong. Please try again, or email hello@heypsych.com."}
      </p>
    </form>
  );
}
