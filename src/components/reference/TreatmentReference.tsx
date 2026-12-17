/**
 * A treatment or medication, as a visual reference.
 *
 * The same system as a condition: what it is called and what it is, in
 * plain words; the few facts that orient (what it's for, when it starts
 * working, what to know); then the dimensions the record holds as tabs
 * (what it's for, what to expect, side effects, your situation, when to
 * get help). The interactive explorers are the existing ones, fed by the
 * treatment model; the full clinical guide follows as the deeper layer.
 */

import Link from "next/link";
import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import { buildTreatmentExperience, firstSentence } from "@/domains/treatments/experience/model";
import { UsesExplorer } from "@/components/treatments/experience/UsesExplorer";
import { SideEffectExplorer } from "@/components/treatments/experience/SideEffectExplorer";
import { SituationPicker } from "@/components/treatments/experience/SituationPicker";
import { FeelJourney } from "@/components/treatments/experience/FeelJourney";
import { SaveToPath } from "@/components/path/SaveToPath";
import { treatmentFacts } from "@/domains/path/facts";
import { featureFlags } from "@/lib/config/feature-flags";
import { Waves, toneFor } from "@/components/illustrations/Waves";
import { ReferenceTabs, type ReferenceTab } from "./ReferenceTabs";
import { ComparisonMatrix } from "@/components/visual/ComparisonMatrix";
import type { Matrix } from "@/domains/visual/schema";

const HUBS: Record<string, { label: string; href: string }> = {
  medication: { label: "Medications", href: "/treatments/medications" },
  therapy: { label: "Therapies", href: "/treatments/therapy" },
  supplement: { label: "Supplements", href: "/treatments/supplements" },
  alternative: { label: "Complementary approaches", href: "/treatments/alternative" },
  interventional: { label: "Procedures", href: "/treatments/interventional" },
  investigational: { label: "Investigational", href: "/treatments/investigational" },
};

/**
 * Words that depend on the kind of treatment: who to talk to, whether "approved"
 * and "off-label" apply, and whether the record's risks are reasons to get help
 * at once (a medicine's serious risks) or things worth knowing (a therapy's).
 */
function kindWords(modality: string) {
  switch (modality) {
    case "medication":
      return { clinician: "your prescriber", advice: "your prescriber or pharmacist", effects: "Side effects", drug: true, urgent: true };
    case "investigational":
      return { clinician: "the study team", advice: "a clinician", effects: "Side effects", drug: true, urgent: true };
    case "interventional":
      return { clinician: "the treating clinician", advice: "the treating clinician", effects: "Side effects", drug: true, urgent: true };
    case "therapy":
      return { clinician: "your therapist", advice: "a clinician", effects: "What can be hard", drug: false, urgent: false };
    case "supplement":
      return { clinician: "a clinician or pharmacist", advice: "a clinician or pharmacist", effects: "Side effects", drug: false, urgent: false };
    default:
      return { clinician: "a clinician", advice: "a clinician", effects: "Possible downsides", drug: false, urgent: false };
  }
}

function PanelHead({ title, intro }: { title: string; intro?: string | null }) {
  return (
    <div className="max-w-[46rem]">
      <h2 className="hp-title text-[32px] sm:text-[42px]">{title}</h2>
      {intro && <p className="mt-3 text-[16.5px] leading-relaxed text-label-secondary">{intro}</p>}
    </div>
  );
}

export function TreatmentReference({ treatment, comparison = null, comparedFor = null }: { treatment: TreatmentV3; /** Built on the server: this treatment beside the usual first choices for its main use. */ comparison?: Matrix | null; comparedFor?: string | null }) {
  const x = buildTreatmentExperience(treatment);
  const modality = treatment.taxonomy?.modality ?? "medication";
  const hub = HUBS[modality] ?? { label: "Treatments", href: "/treatments" };
  const words = kindWords(modality);
  const generic = treatment.identity?.generic_name;
  const brands = treatment.identity?.brand_names ?? [];
  // "Sertraline (Zoloft)" reads as Sertraline, with the brand beside the class.
  const title = generic ? generic.replace(/^./, (c) => c.toUpperCase()) : x.name.replace(/\s*\(.*\)\s*$/, "");
  const subtitle = [brands.length ? brands.slice(0, 3).join(", ") : null, x.kind].filter(Boolean).join(" · ");
  const reviewedRaw = treatment.editorial?.lastReviewed ?? treatment.editorial?.lastUpdated;
  const reviewed = reviewedRaw ? new Date(reviewedRaw).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : null;
  const slug = treatment.identity?.slug ?? title.toLowerCase();
  const plainName = title;

  const tabs: ReferenceTab[] = [];
  if (x.uses.length) {
    tabs.push({
      id: "uses",
      label: "What it’s for",
      icon: "look",
      panel: (
        <div>
          <PanelHead title="What it’s for" intro={words.drug ? `Choose a condition to see how ${plainName} is used for it, and whether it is approved for that use.` : `Choose a condition to see how ${plainName} is used for it.`} />
          <div className="mt-8">
            <UsesExplorer uses={x.uses} treatmentName={plainName} drug={words.drug} />
          </div>
        </div>
      ),
    });
  }
  if (x.feel) {
    tabs.push({
      id: "expect",
      label: "What to expect",
      icon: "activity",
      panel: (
        <div>
          <PanelHead title="What to expect" intro="What is common at each point, step by step. The lines are typical experiences written as examples, not quotes from individuals; everyone’s course is different." />
          <div className="mt-8">
            <FeelJourney journey={x.feel} />
          </div>
        </div>
      ),
    });
  }
  if (x.sideEffects.length) {
    tabs.push({
      id: "side-effects",
      label: words.effects,
      icon: "assessment",
      panel: (
        <div>
          <PanelHead
            title={words.effects}
            intro={words.drug ? `How many people in 100 notice each one in clinical studies. Many early side effects fade within a few weeks; tell ${words.clinician} about any that do not.` : `What people commonly find hard, and how often where studies report it. Raise any that last with ${words.clinician}.`}
          />
          <div className="mt-8">
            <SideEffectExplorer effects={x.sideEffects} />
          </div>
        </div>
      ),
    });
  }
  if (x.situations.length) {
    tabs.push({
      id: "situation",
      label: "Your situation",
      icon: "support",
      panel: (
        <div>
          <PanelHead title="Your situation" intro={`Choose what applies. Always talk it through with ${words.clinician}.`} />
          <div className="mt-8">
            <SituationPicker situations={x.situations} advice={words.advice} />
          </div>
        </div>
      ),
    });
  }
  if (x.warnings.length || x.boxedWarning) {
    // A medicine's serious risks are reasons to get help at once; a therapy's are things worth knowing.
    const urgent = words.urgent || Boolean(x.boxedWarning);
    tabs.push({
      id: "safety",
      label: urgent ? "Get help if" : "Worth knowing",
      icon: "related",
      panel: (
        <div>
          <PanelHead title={urgent ? "Get help right away if" : "Worth knowing"} intro={urgent ? null : "Risks the record notes for this treatment."} />
          <div className={`mt-8 rounded-[26px] p-6 sm:p-8 ${urgent ? "bg-terracotta-50" : "bg-ivory"}`}>
            {x.warnings.length > 0 && (
              <ul className="grid gap-x-10 gap-y-2.5 sm:grid-cols-2">
                {x.warnings.map((w) => (
                  <li key={w.headline}>
                    {w.detail ? (
                      <details className="group">
                        <summary className="flex cursor-pointer list-none gap-2.5 py-1 text-[16px] leading-snug text-label-primary [&::-webkit-details-marker]:hidden">
                          <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta-500" />
                          <span className="flex-1">{w.headline}</span>
                          <span aria-hidden className="text-label-tertiary transition-transform group-open:rotate-45">+</span>
                        </summary>
                        <p className="mt-1 pl-4 text-[14px] leading-relaxed text-label-secondary">{w.detail}</p>
                      </details>
                    ) : (
                      <p className="flex gap-2.5 py-1 text-[16px] leading-snug text-label-primary">
                        <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta-500" />
                        {w.headline}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {x.boxedWarning && (
              <p className={`text-[15px] leading-relaxed text-label-secondary ${x.warnings.length ? "mt-6 border-t border-terracotta-200 pt-5" : ""}`}>
                <strong className="text-label-primary">Boxed warning. </strong>
                {x.boxedWarningPlain ?? firstSentence(x.boxedWarning, 400)}
                <span className="mt-2 block text-[13px] text-label-tertiary">Official wording: {firstSentence(x.boxedWarning, 400)}</span>
              </p>
            )}
            <p className="mt-5 text-[15px] font-medium text-label-primary">
              Thoughts of suicide? Call or text{" "}
              <a href="tel:988" className="font-semibold underline underline-offset-4">
                988
              </a>
              , any time (US).
            </p>
          </div>
        </div>
      ),
    });
  }

  if (comparison && comparedFor) {
    tabs.splice(1, 0, {
      id: "compare",
      label: "How it compares",
      icon: "treatment",
      panel: (
        <div>
          <PanelHead title="How it compares" intro={`${plainName} beside the usual first choices for ${comparedFor.toLowerCase()}, on what each treatment’s record holds. A comparison, not a recommendation.`} />
          <div className="mt-8">
            <ComparisonMatrix caption={comparison.caption} columns={comparison.columns} rows={comparison.rows} note={comparison.note} />
          </div>
        </div>
      ),
    });
  }

  const [lead, ...rest] = (x.lede ?? "").split(/(?<=[.!?])\s+/);

  return (
    <div className="bg-canvas" itemScope itemType="https://schema.org/MedicalWebPage">
      <header className="relative isolate overflow-hidden">
        <Waves tone={toneFor(modality)} seed={slug} className="absolute right-0 top-0 -z-10 h-[150px] w-full opacity-70 sm:h-[300px] sm:w-[66%] sm:opacity-95 [mask-image:linear-gradient(to_right,transparent,black_40%)]" />
        <div className="mx-auto max-w-[1320px] px-5 pb-8 pt-6 sm:px-8 sm:pt-8">
          <nav aria-label="Breadcrumb" className="text-[14px] text-label-tertiary">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link href="/treatments" className="font-medium text-evergreen-700 hover:underline">
                  Reference
                </Link>
              </li>
              <li aria-hidden>›</li>
              <li>
                <Link href={hub.href} className="font-medium text-evergreen-700 hover:underline">
                  {hub.label}
                </Link>
              </li>
              <li aria-hidden>›</li>
              <li aria-current="page" className="text-label-secondary">
                {title}
              </li>
            </ol>
          </nav>
          <h1 itemProp="name headline" className={`hp-display mt-6 ${title.length > 22 ? "text-[44px] sm:text-[64px]" : "text-[56px] sm:text-[84px] lg:text-[96px]"}`}>
            {title}
          </h1>
          {subtitle && <p className="mt-2 text-[19px] text-label-secondary sm:text-[22px]">{subtitle}</p>}
          {lead && (
            <>
              <p itemProp="abstract" className="mt-6 max-w-[48rem] text-[18px] leading-relaxed text-label-primary sm:text-[19px]">
                {lead} {rest.length > 0 && <span className="hidden text-label-secondary sm:inline">{rest.join(" ")}</span>}
              </p>
              {rest.length > 0 && (
                <details className="group mt-2 sm:hidden">
                  <summary className="cursor-pointer list-none text-[15px] font-medium text-evergreen-700 [&::-webkit-details-marker]:hidden">
                    <span className="group-open:hidden">Read more</span>
                    <span className="hidden group-open:inline">Less</span>
                  </summary>
                  <p className="mt-2 text-[16px] leading-relaxed text-label-secondary">{rest.join(" ")}</p>
                </details>
              )}
            </>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-[13.5px] text-label-tertiary">
            {reviewed && (
              <span>
                Clinically reviewed {reviewed} ·{" "}
                <Link href="/about/review-methodology" className="underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
                  how we review
                </Link>
              </span>
            )}
            {featureFlags.pathWorkspace && treatment.identity?.slug && <SaveToPath kind="treatment" slug={treatment.identity.slug} name={x.name} facts={treatmentFacts(treatment)} />}
          </div>
          {x.glance.length > 0 && (
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              {x.glance.map((tile) => (
                <a key={tile.id} href={`#${tile.id === "uses" ? "uses" : tile.id === "onset" ? "expect" : "safety"}`} className={`group rounded-[20px] px-5 py-4 transition-shadow hover:shadow-elevated ${tile.tone === "caution" ? "bg-caution-50 ring-1 ring-caution-200" : "bg-white ring-1 ring-separator"}`}>
                  <p className={`text-[12px] font-semibold uppercase tracking-[0.07em] ${tile.tone === "caution" ? "text-caution-700" : "text-label-tertiary"}`}>{tile.label}</p>
                  <p className="mt-1.5 text-[15.5px] leading-snug text-label-primary">{tile.value}</p>
                </a>
              ))}
            </div>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-5 pb-6 sm:px-8">
        {tabs.length > 0 && <ReferenceTabs tabs={tabs} label={`${title}: topics`} />}
        <div className="mt-14 flex flex-col gap-4 border-t border-separator pt-6 text-[13.5px] text-label-tertiary sm:flex-row sm:items-center sm:justify-between">
          <p>Educational information to help you ask good questions. It does not replace advice from {words.advice}.</p>
          <a href="#full-guide" className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
            Clinical detail and sources
          </a>
        </div>
      </div>
    </div>
  );
}
