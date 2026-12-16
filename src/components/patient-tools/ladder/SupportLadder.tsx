"use client";

/**
 * The support ladder — the patient side's guide.
 *
 * Stepped care, drawn as four flat steps rising from on your own to a
 * prescriber, each in its own colour, with crisis help as the ground every
 * step stands on. Choosing a step opens what it is, what it looks like, what
 * it usually costs, when people step up, and the options on it. Two lenses —
 * what's on your mind, how you'd pay — re-tune every step at once. Nothing is
 * asked in sequence and nothing is scored; the lenses stay on this device.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowRight, Armchair, MessagesSquare, Phone, Pill, Smartphone, type LucideIcon } from "lucide-react";
import { NEEDS, type FinderApp, type NeedId } from "@/domains/patient-tools/finder/model";
import {
  STEPS,
  onStep,
  nearestWithOptions,
  stepCounts,
  viewStep,
  type Lens,
  type StepId,
  type Wallet,
} from "@/domains/patient-tools/ladder/model";
import { shelfOrder } from "@/domains/patient-tools/shelves/model";
import { FitPicker } from "@/components/patient-tools/fit/FitPicker";
import type { SponsoredPlacement } from "@/lib/commercial/placements";
import { SponsoredCard } from "@/components/commercial/SponsoredCard";
import { TONES, type CareTone } from "@/components/care/tones";

const STORAGE_KEY = "hp:ladder";

const STEP_LOOK: Record<StepId, { tone: CareTone; icon: LucideIcon; height: string }> = {
  "self-guided": { tone: "botanical", icon: Smartphone, height: "h-[58%]" },
  peer: { tone: "sky", icon: MessagesSquare, height: "h-[72%]" },
  therapist: { tone: "mist", icon: Armchair, height: "h-[86%]" },
  prescriber: { tone: "terracotta", icon: Pill, height: "h-full" },
};

function Stairs({ selected, counts, onSelect }: { selected: number; counts: Record<StepId, number>; onSelect: (i: number) => void }) {
  return (
    <div>
      <div role="group" aria-label="Levels of support" className="flex h-[204px] items-end gap-1.5 sm:h-[250px] sm:gap-3 lg:h-[318px]">
        {STEPS.map((s, i) => {
          const look = STEP_LOOK[s.id];
          const t = TONES[look.tone];
          const Icon = look.icon;
          const active = i === selected;
          const empty = counts[s.id] === 0;
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(i)}
              className={`group relative flex min-w-0 flex-1 flex-col items-start rounded-[16px] p-2 text-left transition-[background-color,box-shadow,transform] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none sm:rounded-[22px] sm:p-4 ${look.height} ${
                active ? "bg-evergreen-800 shadow-elevated" : `${t.ground} ring-1 ring-black/[0.04] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0`
              } ${empty && !active ? "opacity-60" : ""}`}
            >
              <span className={`flex h-7 w-7 items-center justify-center rounded-[10px] sm:h-10 sm:w-10 sm:rounded-[13px] ${active ? "bg-white/[0.12] text-botanical-200" : `${t.well} ${t.icon}`}`}>
                <Icon aria-hidden className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <span className={`mt-2 text-[12.5px] font-semibold leading-tight sm:mt-3 sm:text-[16px] ${active ? "text-white" : "text-label-primary"}`}>{s.label}</span>
              <span className={`mt-0.5 text-[12px] tabular-nums sm:text-[13.5px] ${active ? "text-white/75" : "text-label-secondary"}`}>
                {counts[s.id]}
                <span className="sr-only sm:not-sr-only"> {counts[s.id] === 1 ? "option" : "options"}</span>
              </span>
            </button>
          );
        })}
      </div>
      {/* The ground every step stands on. */}
      <a
        href="tel:988"
        className="mt-2 flex min-h-[44px] items-center gap-2.5 rounded-[14px] bg-terracotta-50 px-3.5 py-2 text-[13.5px] text-terracotta-800 ring-1 ring-terracotta-100 transition-colors hover:bg-terracotta-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:mt-3 sm:text-[14px]"
      >
        <Phone aria-hidden className="h-4 w-4 shrink-0" />
        <span>
          <span className="font-semibold">Crisis help, from any step:</span> call or text 988
        </span>
      </a>
    </div>
  );
}

// ---------------------------------------------------------------------------

function Chip({ on, onClick, children, count }: { on: boolean; onClick: () => void; children: React.ReactNode; count?: number }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
        on ? "bg-evergreen-800 text-white" : "bg-white text-label-primary ring-1 ring-separator hover:ring-label-tertiary"
      }`}
    >
      {children}
      {count !== undefined && <span className={`text-[12px] tabular-nums ${on ? "text-white/70" : "text-label-tertiary"}`}>{count}</span>}
    </button>
  );
}

const lensRow = "-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden";

export function SupportLadder({
  apps,
  prices,
  fixedNeed = null,
  placement = null,
}: {
  apps: FinderApp[];
  prices: Record<string, string | null>;
  /** On a need's own page the lens is set and hidden. */
  fixedNeed?: NeedId | null;
  placement?: SponsoredPlacement | null;
}) {
  const [selected, setSelected] = useState(0);
  const [lens, setLens] = useState<Lens>({ need: fixedNeed, wallet: "any" });
  const restored = useRef(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const v = JSON.parse(raw) as { step?: number; need?: string | null; wallet?: Wallet };
        if (typeof v.step === "number" && v.step >= 0 && v.step < STEPS.length) setSelected(v.step);
        setLens((l) => ({
          need: fixedNeed ?? (NEEDS.some((n) => n.id === v.need) ? (v.need as NeedId) : l.need),
          wallet: v.wallet === "free" || v.wallet === "insurance" ? v.wallet : "any",
        }));
      }
    } catch {
      // Storage unavailable: start fresh.
    }
    restored.current = true;
  }, [fixedNeed]);

  useEffect(() => {
    if (!restored.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ step: selected, need: fixedNeed ? undefined : lens.need, wallet: lens.wallet }));
    } catch {
      // Ignore.
    }
  }, [selected, lens, fixedNeed]);

  const counts = useMemo(() => stepCounts(apps, lens), [apps, lens]);
  const step = STEPS[selected];
  const view = useMemo(() => viewStep(apps, step, lens, (s) => prices[s] ?? null), [apps, step, lens, prices]);
  const stepApps = useMemo(() => apps.filter((a) => onStep(a, step, lens)).sort(shelfOrder), [apps, step, lens]);
  const nearest = view.count === 0 ? nearestWithOptions(counts, step.id) : null;
  const needLabel = lens.need ? NEEDS.find((n) => n.id === lens.need)?.label.toLowerCase() : null;
  const look = STEP_LOOK[step.id];

  const choose = (i: number) => setSelected(Math.max(0, Math.min(STEPS.length - 1, i)));
  const needCount = (id: NeedId | null) => apps.filter((a) => a.open && (!id || a.needs.includes(id)) && (lens.wallet === "any" || a.pay.includes(lens.wallet))).length;

  return (
    <div className="overflow-hidden rounded-[30px] bg-white ring-1 ring-separator">
      {/* Lenses */}
      <div className="space-y-4 border-b border-separator bg-ivory/60 px-5 py-5 sm:px-8">
        {!fixedNeed && (
          <div>
            <p className="mb-2 text-[13px] font-semibold text-label-secondary">What&rsquo;s on your mind</p>
            <div className={lensRow} role="group" aria-label="What's on your mind">
              <Chip on={!lens.need} onClick={() => setLens((l) => ({ ...l, need: null }))}>
                Anything
              </Chip>
              {NEEDS.filter((n) => n.id !== "find-support").map((n) => (
                <Chip key={n.id} on={lens.need === n.id} onClick={() => setLens((l) => ({ ...l, need: l.need === n.id ? null : n.id }))} count={needCount(n.id)}>
                  {n.label}
                </Chip>
              ))}
            </div>
          </div>
        )}
        <div>
          <p className="mb-2 text-[13px] font-semibold text-label-secondary">How you&rsquo;d pay</p>
          <div className={lensRow} role="group" aria-label="How you'd pay">
            {(
              [
                ["any", "Any way"],
                ["free", "Free"],
                ["insurance", "Insurance"],
              ] as [Wallet, string][]
            ).map(([id, label]) => (
              <Chip key={id} on={lens.wallet === id} onClick={() => setLens((l) => ({ ...l, wallet: id }))}>
                {label}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* The steps */}
        <div className="px-5 pb-6 pt-6 sm:px-8 sm:pt-8 lg:border-r lg:border-separator">
          <p className="max-w-[26rem] text-[15px] leading-snug text-label-secondary">
            Most people start with the least support that fits, and step up if it isn&rsquo;t enough. Choose a step.
          </p>
          <div className="mt-5">
            <Stairs selected={selected} counts={counts} onSelect={choose} />
          </div>
        </div>

        {/* What this step is */}
        <div key={step.id} className="hp-panel-in border-t border-separator px-5 py-6 sm:px-8 sm:py-8 lg:border-t-0" aria-live="polite">
          <p className={`text-[13px] font-semibold ${TONES[look.tone].ink}`}>
            Step {selected + 1} of {STEPS.length} · {step.label}
          </p>
          <h3 className="hp-heading mt-1.5 text-[28px] sm:text-[32px]">{step.title}</h3>
          <p className="mt-2.5 text-[15.5px] leading-relaxed text-label-secondary">{step.looksLike}</p>

          <ul className="mt-4 flex flex-wrap gap-1.5">
            {step.goodFor.map((g) => (
              <li key={g} className={`rounded-full px-3 py-1 text-[13px] text-label-primary ${TONES[look.tone].ground}`}>
                {g}
              </li>
            ))}
          </ul>

          <dl className="mt-5 grid grid-cols-3 divide-x divide-separator rounded-[18px] bg-canvas py-3 text-center ring-1 ring-separator">
            <div className="flex flex-col-reverse px-2">
              <dt className="mt-1 text-[12px] leading-tight text-label-tertiary">options{needLabel ? ` for ${needLabel}` : ""}</dt>
              <dd className="text-[22px] font-semibold leading-none tabular-nums text-label-primary">{view.count}</dd>
            </div>
            <div className="flex flex-col-reverse px-2">
              <dt className="mt-1 text-[12px] leading-tight text-label-tertiary">{view.typicalMonthly ? "typical listed price a month" : "free to start"}</dt>
              <dd className="text-[22px] font-semibold leading-none tabular-nums text-label-primary">{view.typicalMonthly ? `$${view.typicalMonthly}` : view.freeCount}</dd>
            </div>
            <div className="flex flex-col-reverse px-2">
              <dt className="mt-1 text-[12px] leading-tight text-label-tertiary">take insurance</dt>
              <dd className="text-[22px] font-semibold leading-none tabular-nums text-label-primary">{view.insuranceCount}</dd>
            </div>
          </dl>

          {view.count > 0 ? (
            <a
              href="#which-fits"
              className="mt-5 flex min-h-[48px] items-center justify-between gap-3 rounded-[16px] bg-evergreen-700 px-4 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              <span>Which {step.label.toLowerCase()} option fits you?</span>
              <ArrowDown aria-hidden className="h-4 w-4" />
            </a>
          ) : (
            <div className="mt-5 rounded-[16px] bg-fill-quaternary px-4 py-4">
              <p className="text-[15px] text-label-primary">Nothing on this step with those lenses yet.</p>
              {nearest && (
                <button type="button" onClick={() => choose(STEPS.findIndex((s) => s.id === nearest))} className="mt-1 inline-flex min-h-[36px] items-center gap-1 text-[15px] font-medium text-evergreen-700">
                  Try {STEPS.find((s) => s.id === nearest)?.label.toLowerCase()} <ArrowRight aria-hidden className="h-4 w-4" />
                </button>
              )}
            </div>
          )}

          <div className="mt-5 border-t border-separator pt-4">
            <p className="text-[14.5px] leading-relaxed text-label-secondary">
              <span className="font-medium text-label-primary">When people step up: </span>
              {step.stepUp}
            </p>
            {selected < STEPS.length - 1 && (
              <button type="button" onClick={() => choose(selected + 1)} className="mt-1.5 inline-flex min-h-[36px] items-center gap-1 text-[14.5px] font-medium text-evergreen-700 hover:underline">
                Step up to {STEPS[selected + 1].label.toLowerCase()} <ArrowRight aria-hidden className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Which one fits — full width, for the chosen step */}
      {stepApps.length > 0 && (
        <div id="which-fits" className="scroll-mt-28 border-t border-separator px-5 py-8 sm:px-8 sm:py-10">
          <FitPicker
            key={step.id}
            apps={stepApps}
            step={step.id}
            allHref={step.href}
            title={`Which ${step.label.toLowerCase()} option is right for you?`}
            noun={needLabel ? `options for ${needLabel}` : "options"}
          />
          {placement && (
            <div className="mt-6 max-w-2xl">
              <SponsoredCard placement={placement} source="support-ladder" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
