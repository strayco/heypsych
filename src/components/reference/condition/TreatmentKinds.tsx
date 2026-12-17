/**
 * The treatments HeyPsych's records connect to a condition, by kind, each a
 * link to its own page. Grouped by kind, never by a claimed tier: the records
 * say which conditions a treatment is used for and whether that use is
 * FDA-approved, not what is "best". Within a kind, the usual first choices
 * lead (the domain's guideline ordering), then approved uses, then A–Z.
 */

import Link from "next/link";
import { Check } from "lucide-react";
import type { TreatmentForCondition } from "@/domains/treatments/experience/treatments-for-condition";

const KINDS: { id: string; label: string; note?: string; match: (m: string) => boolean }[] = [
  { id: "medication", label: "Medications", match: (m) => m === "medication" },
  { id: "therapy", label: "Therapies", match: (m) => m === "therapy" },
  { id: "interventional", label: "Brain stimulation and procedures", match: (m) => m === "interventional" },
  { id: "complementary", label: "Supplements and complementary approaches", note: "Not approved as treatments; each page says what the evidence shows.", match: (m) => m === "supplement" || m === "alternative" },
  { id: "research", label: "In research", note: "Studied in clinical trials; not approved for this condition.", match: (m) => m === "investigational" },
];

const SHOWN = 6;

export function treatmentGroups(treatments: TreatmentForCondition[]) {
  const tier = (t: TreatmentForCondition) => (t.use === "primary" ? 0 : t.use === "secondary" ? 2 : 4) + (t.fdaApproved ? 0 : 1);
  return KINDS.map((k) => ({
    ...k,
    items: treatments.filter((t) => k.match(t.modality)).sort((a, b) => a.weight - b.weight || tier(a) - tier(b) || a.name.localeCompare(b.name)),
  })).filter((g) => g.items.length > 0);
}

function Item({ t }: { t: TreatmentForCondition }) {
  return (
    <li className="break-inside-avoid">
      <Link href={`/treatments/${t.slug}`} className="group inline-flex min-h-9 items-baseline gap-1.5 py-1 text-[15.5px] leading-snug text-label-primary">
        <span className="underline decoration-transparent underline-offset-4 group-hover:text-evergreen-800 group-hover:decoration-evergreen-300">{t.name}</span>
        {t.fdaApproved && (
          <>
            <Check aria-hidden className="h-3.5 w-3.5 shrink-0 translate-y-[2px] text-evergreen-700" />
            <span className="sr-only">(FDA-approved for this condition)</span>
          </>
        )}
        {t.use === "off_label" && <span className="text-[13px] text-label-tertiary">off-label</span>}
      </Link>
    </li>
  );
}

export function TreatmentKinds({ treatments }: { treatments: TreatmentForCondition[] }) {
  const groups = treatmentGroups(treatments);
  if (groups.length === 0) return null;
  const anyApproved = treatments.some((t) => t.fdaApproved);
  return (
    <div>
      <div className="grid gap-x-12 gap-y-10 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => (
          <div key={g.id} className="min-w-0">
            <h4 className="hp-subheading flex items-baseline justify-between gap-3 border-b border-separator pb-2">
              <span>{g.label}</span>
              <span className="hp-figures text-[13px] font-normal text-label-tertiary">{g.items.length}</span>
            </h4>
            {g.note && <p className="mt-2 text-[13.5px] leading-snug text-label-tertiary">{g.note}</p>}
            <ul className="mt-2">
              {g.items.slice(0, SHOWN).map((t) => (
                <Item key={t.slug} t={t} />
              ))}
            </ul>
            {g.items.length > SHOWN && (
              <details className="group">
                <summary className="inline-flex min-h-10 cursor-pointer list-none items-center text-[14.5px] font-medium text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700 [&::-webkit-details-marker]:hidden">
                  <span className="group-open:hidden">All {g.items.length}</span>
                  <span className="hidden group-open:inline">Fewer</span>
                </summary>
                <ul>
                  {g.items.slice(SHOWN).map((t) => (
                    <Item key={t.slug} t={t} />
                  ))}
                </ul>
              </details>
            )}
          </div>
        ))}
      </div>
      <p className="mt-8 max-w-[52rem] text-[13.5px] leading-relaxed text-label-tertiary">
        {anyApproved && (
          <>
            <Check aria-hidden className="inline h-3.5 w-3.5 align-[-2px] text-evergreen-700" /> marks an FDA-approved use for this condition.{" "}
          </>
        )}
        Off-label means a prescriber may use it for this outside its approval. A list is not a recommendation; the right choice is worked out with a clinician.
      </p>
    </div>
  );
}
