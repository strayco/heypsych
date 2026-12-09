"use client";

/**
 * The practice, described in one sentence. Every underlined word is a
 * control; changing one changes the practice profile, and the map, the
 * software and the numbers follow it. The full questionnaire (states and
 * every other detail) stays one link away.
 */

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { ClinicalRole, DeliveryModel, PracticeSizeBucket } from "@/domains/architect/schemas/fingerprint";
import type { PaymentModel, PracticeProfile, PracticeService, PracticeStage, PrescribingScope } from "@/domains/architect/schemas/practice-project";
import { hasPrescribingRole } from "@/domains/architect/adapters/profile-to-fingerprint";
import { headcountFromProfile } from "@/domains/practice-economics/examples";

const ROLE_WORDS: Partial<Record<ClinicalRole, string>> = {
  therapist: "therapy",
  counselor: "counseling",
  "social-worker": "social work",
  psychologist: "psychology",
  psychiatrist: "psychiatry",
  "psychiatric-np": "psychiatric nurse practitioner",
};

const STAGE_WORDS: Record<PracticeStage, string> = {
  new: "just starting out",
  established: "already running",
  expanding: "growing",
  updating: "replacing its tools",
};

const DELIVERY_WORDS: Record<DeliveryModel, string> = {
  "in-person": "in person",
  hybrid: "in person and by video",
  telehealth: "by video only",
};

const PAYMENT_WORDS: Record<PaymentModel, string> = {
  cash: "clients directly",
  insurance: "insurance",
  both: "clients and insurance",
};

const SERVICE_WORDS: Record<PracticeService, string> = {
  psychotherapy: "therapy",
  "couples-family-therapy": "couples and family work",
  "group-therapy": "groups",
  "psychological-testing": "testing",
  "medication-management": "medication management",
  "substance-use-treatment": "substance use treatment",
  "outcome-measurement": "outcome measures",
};

const PRESCRIBING_WORDS: Record<PrescribingScope, string> = {
  none: "does not prescribe",
  "non-controlled": "prescribes, not controlled substances",
  controlled: "prescribes controlled substances",
};

const HEADCOUNTS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 30];

export function bucketFor(count: number): PracticeSizeBucket {
  if (count <= 1) return "solo";
  if (count <= 5) return "2-5";
  if (count <= 10) return "6-10";
  if (count <= 25) return "11-25";
  if (count <= 50) return "26-50";
  if (count <= 100) return "51-100";
  if (count <= 250) return "101-250";
  return "250+";
}

const list = (words: string[]) =>
  words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;

export function PracticeSentence({ profile, onChange, size = "lg" }: { profile: PracticeProfile; onChange: (next: PracticeProfile) => void; size?: "lg" | "md" }) {
  const set = (patch: Partial<PracticeProfile>) => onChange({ ...profile, ...patch });
  const headcount = headcountFromProfile(profile);
  const roles = profile.roles.filter((r) => ROLE_WORDS[r]);
  const services = profile.services.length ? profile.services : (["psychotherapy"] as PracticeService[]);

  return (
    <p className={`font-display leading-[1.4] tracking-[-0.005em] ${size === "md" ? "text-[20px] text-label-secondary sm:text-[24px] lg:text-[27px]" : "text-[28px] text-label-primary sm:text-[36px] lg:text-[42px]"}`}>
      A{" "}
      <Choice
        label="Clinicians"
        value={headcount === 1 ? "solo" : `${headcount}-clinician`}
        options={HEADCOUNTS.map((n) => ({ id: String(n), label: n === 1 ? "Solo, just me" : `${n} clinicians` }))}
        selected={[String(headcount)]}
        onPick={(id) => {
          const n = Number(id);
          set({ size: bucketFor(n), providerCount: n });
        }}
      />{" "}
      <Choice
        label="Kind of practice"
        multi
        value={roles.length ? list(roles.map((r) => ROLE_WORDS[r]!)) : "mental health"}
        options={(Object.keys(ROLE_WORDS) as ClinicalRole[]).map((r) => ({ id: r, label: ROLE_WORDS[r]! }))}
        selected={roles}
        onPick={(id) => {
          const role = id as ClinicalRole;
          const next = profile.roles.includes(role) ? profile.roles.filter((r) => r !== role) : [...profile.roles, role];
          if (next.length === 0) return;
          set({ roles: next, prescribing: hasPrescribingRole(next) ? (profile.prescribing ?? "non-controlled") : undefined });
        }}
      />{" "}
      practice,{" "}
      <Choice
        label="Stage"
        value={STAGE_WORDS[profile.stage ?? "new"]}
        options={(Object.keys(STAGE_WORDS) as PracticeStage[]).map((s) => ({ id: s, label: STAGE_WORDS[s] }))}
        selected={[profile.stage ?? "new"]}
        onPick={(id) => set({ stage: id as PracticeStage })}
      />
      , seeing clients{" "}
      <Choice
        label="How you see clients"
        value={DELIVERY_WORDS[profile.delivery ?? "hybrid"]}
        options={(Object.keys(DELIVERY_WORDS) as DeliveryModel[]).map((d) => ({ id: d, label: DELIVERY_WORDS[d] }))}
        selected={[profile.delivery ?? "hybrid"]}
        onPick={(id) => set({ delivery: id as DeliveryModel })}
      />
      , paid by{" "}
      <Choice
        label="Who pays"
        value={PAYMENT_WORDS[profile.payment ?? "cash"]}
        options={(Object.keys(PAYMENT_WORDS) as PaymentModel[]).map((p) => ({ id: p, label: PAYMENT_WORDS[p] }))}
        selected={[profile.payment ?? "cash"]}
        onPick={(id) => set({ payment: id as PaymentModel })}
      />
      , offering{" "}
      <Choice
        label="Services"
        multi
        value={list(services.map((s) => SERVICE_WORDS[s]))}
        options={(Object.keys(SERVICE_WORDS) as PracticeService[]).map((s) => ({ id: s, label: SERVICE_WORDS[s] }))}
        selected={services}
        onPick={(id) => {
          const s = id as PracticeService;
          const next = services.includes(s) ? services.filter((x) => x !== s) : [...services, s];
          if (next.length) set({ services: next });
        }}
      />
      {hasPrescribingRole(profile.roles) && (
        <>
          , and{" "}
          <Choice
            label="Prescribing"
            value={PRESCRIBING_WORDS[profile.prescribing ?? "non-controlled"]}
            options={(Object.keys(PRESCRIBING_WORDS) as PrescribingScope[]).map((p) => ({ id: p, label: PRESCRIBING_WORDS[p] }))}
            selected={[profile.prescribing ?? "non-controlled"]}
            onPick={(id) => set({ prescribing: id as PrescribingScope })}
          />
        </>
      )}
      .
    </p>
  );
}

function Choice({
  label,
  value,
  options,
  selected,
  onPick,
  multi = false,
}: {
  label: string;
  value: ReactNode;
  options: { id: string; label: string }[];
  selected: string[];
  onPick: (id: string) => void;
  multi?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        (ref.current?.querySelector("button") as HTMLButtonElement | null)?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <span ref={ref} className="relative inline">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${label}: ${typeof value === "string" ? value : ""}. Change`}
        onClick={() => setOpen((o) => !o)}
        className="rounded-sm text-accent-700 underline decoration-accent-300 decoration-2 underline-offset-[0.18em] transition-colors hover:decoration-accent-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {value}
      </button>
      {open && (
        <span
          id={id}
          role="group"
          aria-label={label}
          className="absolute left-0 top-full z-40 mt-2 block w-[min(18rem,80vw)] rounded-xl border border-separator bg-surface p-1.5 font-sans shadow-floating motion-safe:animate-[sheetIn_160ms_ease-out]"
        >
          <span className="block px-2.5 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-label-tertiary">{label}</span>
          {options.map((o) => {
            const on = selected.includes(o.id);
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  onPick(o.id);
                  if (!multi) setOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[15px] leading-snug tracking-normal ${on ? "bg-accent-tint font-medium text-label-primary" : "text-label-secondary hover:bg-fill-quaternary hover:text-label-primary"}`}
              >
                {o.label}
                {on && <span aria-hidden className="ml-3 h-1.5 w-1.5 rounded-full bg-accent" />}
              </button>
            );
          })}
          {multi && (
            <button type="button" onClick={() => setOpen(false)} className="mt-1 w-full rounded-lg px-2.5 py-2 text-left text-[13px] font-medium tracking-normal text-label-primary hover:bg-fill-quaternary">
              Done
            </button>
          )}
        </span>
      )}
    </span>
  );
}
