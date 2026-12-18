"use client";

/**
 * Where a plan begins: the decision in front of the clinician, in their own
 * words. Starting out or running a practice already, one choice opens that
 * practice worked out from examples marked as examples, with the change it
 * is about already previewed. Nothing is asked first that the practice
 * cannot show the consequence of later.
 */

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Calculator, ClipboardCheck, DoorOpen, Loader2, Repeat, ShieldCheck, Sprout, TrendingUp, UserPlus, UsersRound, Video } from "lucide-react";
import type { ClinicalRole } from "@/domains/architect/schemas/fingerprint";
import { ENTRIES, ROLE_CHOICES, type EntryContract, type EntryId } from "@/domains/architect/plan";
import { ILLUSTRATIONS } from "@/lib/illustrations/registry";
import type { IconType } from "../workspace/stage-ui";

const ICON: Record<EntryId, IconType> = {
  start: Sprout,
  "leave-job": DoorOpen,
  group: UsersRound,
  costs: Calculator,
  insurance: ShieldCheck,
  telehealth: Video,
  "add-clinician": UserPlus,
  "choose-tool": Repeat,
  admin: ClipboardCheck,
  improve: TrendingUp,
};

const GROUPS: { id: EntryContract["group"]; title: string; note: string; tint: string }[] = [
  { id: "starting", title: "Starting out", note: "From HeyPsych’s examples, marked as examples until you set your own.", tint: "bg-botanical-100 text-botanical-800" },
  { id: "running", title: "A practice you run", note: "From what you have: add your tools and numbers whenever you like.", tint: "bg-sky-100 text-sky-800" },
];

export function IntentionEntry({ ready, failed = false, onChoose }: { ready: boolean; failed?: boolean; onChoose: (entry: EntryContract, role: ClinicalRole) => void }) {
  const [role, setRole] = useState<ClinicalRole>("therapist");
  const [chosen, setChosen] = useState<EntryContract | null>(null);
  const waiting = chosen !== null && !ready;
  const art = ILLUSTRATIONS["practice-room"];

  const fired = useRef(false);
  // Open the plan once the catalog is in (at once, unless it is still loading).
  useEffect(() => {
    if (!chosen || !ready || fired.current) return;
    fired.current = true;
    onChoose(chosen, role);
  }, [chosen, ready, role, onChoose]);

  return (
    <section className="mx-auto grid w-full max-w-[1320px] gap-x-16 gap-y-10 px-5 pb-24 pt-10 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pt-16">
      <div className="min-w-0">
        <p className="hp-eyebrow">Practice Architect</p>
        <h1 className="hp-title mt-3">What are you deciding?</h1>
        <p className="hp-lede mt-5 max-w-[32rem]">
          Choose the decision in front of you. Your practice opens already worked out, and any change shows what it would do across the practice before you make it.
        </p>
        <fieldset className="mt-8">
          <legend className="text-[14px] font-medium text-label-secondary">You are a</legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {ROLE_CHOICES.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={role === r.id}
                onClick={() => setRole(r.id)}
                className={`min-h-[44px] rounded-full px-4 text-[14.5px] ring-1 transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-evergreen-500/50 ${
                  role === r.id ? "bg-evergreen-800 font-medium text-white ring-evergreen-800" : "bg-white text-label-primary ring-separator hover:ring-evergreen-300"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </fieldset>
        {failed && (
          <p role="alert" className="mt-6 max-w-[32rem] rounded-2xl border border-caution-border bg-caution-tint px-4 py-3 text-[14px] text-label-primary">
            The product catalog did not load, so a practice cannot be worked out yet. Reload the page to try again.
          </p>
        )}
        <div aria-hidden className="relative mt-10 hidden aspect-[4/3] max-w-[30rem] overflow-hidden rounded-[28px] lg:block" style={{ background: art.ground }}>
          <Image src={art.src} alt="" width={art.width} height={art.height} unoptimized priority className="h-full w-full object-cover" style={{ objectPosition: art.focus }} />
        </div>
        <p className="mt-8 max-w-[32rem] text-[13.5px] leading-relaxed text-label-tertiary">
          What you enter stays in this browser. Want to see the whole field first?{" "}
          <Link href="/practice" className="font-medium text-label-secondary underline decoration-separator underline-offset-4 hover:text-label-primary">
            Discover practice technology
          </Link>
          .
        </p>
      </div>

      <div className="min-w-0 space-y-8 lg:pt-2">
        {GROUPS.map((g) => (
          <section key={g.id} aria-labelledby={`entry-${g.id}`}>
            <h2 id={`entry-${g.id}`} className="hp-heading">
              {g.title}
            </h2>
            <p className="mt-1 text-[14.5px] text-label-secondary">{g.note}</p>
            <ul className="mt-4 divide-y divide-separator overflow-hidden rounded-[24px] bg-white ring-1 ring-separator">
              {ENTRIES.filter((e) => e.group === g.id).map((e) => {
                const Icon = ICON[e.id];
                const busy = waiting && chosen?.id === e.id;
                return (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => setChosen(e)}
                      disabled={waiting || failed}
                      className="group flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-ivory/70 focus-visible:bg-ivory/70 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-evergreen-500/50 disabled:cursor-default sm:px-6 sm:py-5"
                    >
                      <span aria-hidden className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${g.tint}`}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-[21px] font-medium leading-tight tracking-[-0.01em] text-label-primary sm:text-[23px]">{e.title}</span>
                        <span className="mt-1 block text-[14.5px] leading-snug text-label-secondary">{e.promise}</span>
                      </span>
                      {busy ? (
                        <Loader2 aria-label="Opening" className="h-5 w-5 shrink-0 animate-spin text-label-tertiary" />
                      ) : (
                        <ArrowRight aria-hidden className="h-5 w-5 shrink-0 text-label-tertiary transition-transform group-hover:translate-x-1 group-hover:text-evergreen-800 motion-reduce:transition-none" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}
