/**
 * The pathway panels of a treatment reference. Each is one heading, a short
 * explanation, one visual built from the record and one next step, and each
 * returns null when the record has nothing for it, so a sparse record simply
 * has fewer pathways instead of empty ones.
 */

import Link from "next/link";
import { Phone } from "lucide-react";
import type { Situation, Warning } from "@/domains/treatments/experience/model";
import type { SideEffect } from "@/domains/treatments/experience/model";
import type { CourseModel, EvidenceModel, ParticipationModel, ProvidersModel, RisksModel, TimelineModel, TreatmentKind } from "@/domains/visual/treatment-visuals";
import type { SafetyModel } from "@/domains/visual/treatment-guide";
import type { RelatedTreatment } from "@/domains/visual/treatment-relations";
import type { GuidelineSource } from "@/domains/treatments/first-choices";
import type { Matrix, Stage } from "@/domains/visual/schema";
import type { BriefQuestion } from "@/domains/path/questions";
import { Timeline } from "@/components/visual/Timeline";
import { Pathway } from "@/components/visual/Pathway";
import { ComparisonMatrix } from "@/components/visual/ComparisonMatrix";
import { Indications, type IndicationTier } from "./Indications";
import { SideEffectRates } from "./SideEffectRates";
import { Items, NextLink, Panel, PathLink, Sub } from "./parts";

/** A condition name inside a sentence: "major depressive disorder", but "PTSD" and "OCD" stay. */
const inSentence = (name: string) => (/^[A-Z]{2,}\b/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1));

/** Who a reader talks to about this kind of treatment. */
export function clinicianFor(kind: TreatmentKind): string {
  switch (kind) {
    case "medication":
      return "your prescriber";
    case "therapy":
      return "a therapist";
    case "supplement":
      return "a clinician or pharmacist";
    case "investigational":
      return "the study team";
    default:
      return "a clinician";
  }
}

const medicineKind = (kind: TreatmentKind) => kind === "medication" || kind === "supplement";

/** The pathway after this one in the guide, when there is one. */
export type NextPathway = { to: string; label: string } | null;
const nextLink = (next: NextPathway) => (next ? <PathLink to={next.to}>{next.label}</PathLink> : undefined);

// ---------------------------------------------------------------------------
// What it's for

export function UsesPanel({ tiers, kind, approved, offLabel, outcomes = [], next }: { tiers: IndicationTier[]; kind: TreatmentKind; approved: number; offLabel: number; outcomes?: Stage[]; next: NextPathway }) {
  const total = tiers.reduce((n, t) => n + t.uses.length, 0);
  if (total === 0 && outcomes.length === 0) return null;
  const drugLike = kind === "medication" || kind === "procedure";
  const intro =
    drugLike && approved > 0
      ? `FDA approval covers ${approved === total ? (approved === 1 ? "this use" : `all ${approved} of these uses`) : `${approved} of these uses`}.${offLabel ? ` Prescribers also use it off-label, for conditions it is not approved for; that is common and legal.` : ""}`
      : drugLike && offLabel > 0 && offLabel === total
        ? "In mental health care it is used off-label, for conditions it is not approved for; that is common and legal."
        : null;
  return (
    <Panel title="What it’s for" intro={intro} next={nextLink(next)}>
      {total > 0 && <Indications tiers={tiers} />}
      {outcomes.length > 0 && (
        <div className={total > 0 ? "mt-12" : ""}>
          <Sub>What can change over a course</Sub>
          <p className="mt-1 text-[15px] text-label-secondary">As the record describes it, early on, in the short term and over the long term.</p>
          <div className="mt-6">
            <Timeline stages={outcomes} label="What can change over a course" tone="evergreen" />
          </div>
        </div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// When it works (medicines, supplements)

export function ExpectPanel({ name, timeline, notes, when, next }: { name: string; timeline: TimelineModel; notes: { label: string | null; text: string }[]; when: string | null; next: NextPathway }) {
  const hasTimeline = timeline.stages.length >= 2;
  if (!hasTimeline && notes.length === 0 && !when) return null;
  return (
    <Panel title="When it works" intro={timeline.intro} next={nextLink(next)}>
      {hasTimeline ? (
        <Timeline stages={timeline.stages} label={`What to expect over time with ${name}`} />
      ) : notes.length > 0 ? (
        <dl className="grid max-w-[54rem] gap-x-10 gap-y-5 sm:grid-cols-2">
          {notes.map((n) => (
            <div key={n.text} className="border-t border-separator pt-4">
              {n.label && <dt className="hp-subheading">{n.label}</dt>}
              <dd className={`text-[16px] leading-relaxed text-label-secondary ${n.label ? "mt-1" : ""}`}>{n.text}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="hp-figures font-display text-[26px] font-semibold leading-snug text-label-primary sm:text-[30px]">{when}</p>
      )}
      {hasTimeline && <p className="mt-6 text-[13.5px] leading-relaxed text-label-tertiary">The points are the record’s own, in its order, evenly spaced: the line shows sequence, not a timescale.</p>}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Side effects (medicines, supplements)

export function EffectsPanel({ name, effects, summary, next }: { name: string; effects: SideEffect[]; summary: string | null; next: NextPathway }) {
  if (effects.length === 0) return null;
  return (
    <Panel title="Side effects" intro={summary} next={nextLink(next)}>
      <SideEffectRates effects={effects} name={name} />
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Risks

function SituationList({ situations }: { situations: Situation[] }) {
  return (
    <ul className="mt-3 border-t border-separator">
      {situations.map((s) => (
        <li key={s.id} className="border-b border-separator">
          <details className="group">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[16px] font-medium text-label-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent [&::-webkit-details-marker]:hidden">
              {s.label}
              <span aria-hidden className="text-[20px] leading-none text-label-tertiary transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none">
                +
              </span>
            </summary>
            <div className="space-y-2 pb-4 text-[15px] leading-relaxed text-label-secondary">
              {s.text.split("\n").map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}

const EMERGENCY = /medical emergency|\bemergency\b|urgent care|hospital care|call 911|get urgent help/i;

function SeriousList({ serious }: { serious: Warning[] }) {
  return (
    <ul className="mt-3 grid gap-4">
      {serious.map((w) => {
        const urgent = EMERGENCY.test(`${w.headline} ${w.detail ?? ""}`);
        return (
          <li key={w.headline} className="flex gap-3">
            <span aria-hidden className="mt-[0.55em] h-2 w-2 shrink-0 rounded-full bg-terracotta-500" />
            <p className="text-[16px] leading-relaxed text-label-primary">
              {urgent && <span className="mr-2 inline-flex -translate-y-px items-center rounded-full bg-terracotta-50 px-2 py-0.5 align-middle text-[12px] font-semibold text-terracotta-800 ring-1 ring-terracotta-200">Get help right away</span>}
              <span className="font-semibold">{w.headline}</span>
              {w.detail && <span className="text-label-secondary">. {w.detail}</span>}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

export function RisksPanel({ kind, safety, risks, situations, summary, next }: { kind: TreatmentKind; safety: SafetyModel; risks: RisksModel; situations: Situation[]; summary: string | null; next: NextPathway }) {
  const { tiers, serious, monitoring, doNotCombine, contraindications } = risks;
  const anything = safety.boxed.length || tiers.length || serious.length || monitoring.length || doNotCombine.length || contraindications.absolute.length || contraindications.relative.length || situations.length;
  if (!anything) return null;
  const medicine = medicineKind(kind);
  const title = medicine ? "Risks and what to watch for" : "Side effects and risks";
  const before = doNotCombine.length > 0 || monitoring.length > 0 || contraindications.absolute.length > 0 || contraindications.relative.length > 0 || situations.length > 0;
  return (
    <Panel title={title} intro={medicine ? null : summary} next={nextLink(next)}>
      {safety.boxed.length > 0 && (
        <div className="mb-10 rounded-[22px] bg-caution-50 px-5 py-5 ring-1 ring-caution-200 sm:px-6">
          <Sub>{safety.boxed.length > 1 ? "Boxed warnings" : "Boxed warning"}</Sub>
          <ul className="mt-3 grid gap-3">
            {safety.boxed.map((w) => (
              <li key={w} className="flex gap-3 text-[16px] leading-relaxed text-label-primary">
                <span aria-hidden className="mt-[0.6em] h-2 w-2 shrink-0 rounded-full bg-caution-600" />
                <span>{w}</span>
              </li>
            ))}
          </ul>
          {safety.boxedOfficial && (
            <details className="group mt-3">
              <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-[15px] font-semibold text-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">Read the warning in the label’s words</span>
                <span className="hidden group-open:inline">The label’s words</span>
              </summary>
              <div className="mt-1 space-y-2 border-l-2 border-caution-300 pl-4 text-[15px] leading-relaxed text-label-secondary">
                {safety.boxedOfficial.split(/\n+/).map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </details>
          )}
        </div>
      )}

      {tiers.length > 0 && (
        <ol className="mb-10 grid gap-x-8 gap-y-6 md:grid-cols-3">
          {tiers.map((tier) => (
            <li key={tier.id} className="border-t-2 border-separator-opaque pt-4">
              <p className="text-[13.5px] font-semibold text-label-tertiary">{tier.label}</p>
              <ul className="mt-2 space-y-2">
                {tier.items.map((i) => (
                  <li key={i} className="text-[16.5px] leading-snug text-label-primary">
                    {i}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}

      <div className={`grid gap-x-14 gap-y-10 ${serious.length && before ? "xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]" : ""}`}>
        {serious.length > 0 && (
          <div>
            <Sub>Serious risks</Sub>
            <SeriousList serious={serious} />
            {safety.suicideRisk && (
              <p className="mt-5 flex items-center gap-2.5 rounded-[16px] bg-terracotta-50 px-4 py-3 text-[15px] font-medium text-label-primary">
                <Phone aria-hidden className="h-4 w-4 shrink-0 text-terracotta-700" />
                <span>
                  Thoughts of suicide? Call or text{" "}
                  <a href="tel:988" className="font-semibold underline underline-offset-4">
                    988
                  </a>{" "}
                  in the US, any time.
                </span>
              </p>
            )}
          </div>
        )}
        {before && (
          <div className="space-y-9">
            {doNotCombine.length > 0 && (
              <div>
                <Sub>Not taken together with</Sub>
                <Items items={doNotCombine} />
              </div>
            )}
            {(contraindications.absolute.length > 0 || contraindications.relative.length > 0) && (
              <div>
                {contraindications.absolute.length > 0 && (
                  <>
                    <Sub>{medicine ? "Usually not used when" : "Usually not started when"}</Sub>
                    <Items items={contraindications.absolute} />
                  </>
                )}
                {contraindications.relative.length > 0 && (
                  <>
                    <Sub className={contraindications.absolute.length ? "mt-7" : ""}>{medicine ? "May need extra care when" : "May need adapting when"}</Sub>
                    <Items items={contraindications.relative} />
                  </>
                )}
              </div>
            )}
            {monitoring.length > 0 && (
              <div>
                <Sub>{kind === "medication" ? "What your prescriber may check" : "What to keep an eye on"}</Sub>
                <Items items={monitoring} tone="calm" />
              </div>
            )}
            {situations.length > 0 && (
              <div>
                <Sub>If one of these applies to you</Sub>
                <SituationList situations={situations} />
              </div>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// How it's taken (medicines, supplements)

export function TakingPanel({ taken, taking, stopping, chapters, next }: { taken: string | null; taking: string | null; stopping: string | null; /** Clinical-reference chapters this panel can open, by id and title. */ chapters: { id: string; title: string }[]; next: NextPathway }) {
  if (!taken && !taking && !stopping) return null;
  return (
    <Panel
      title="How it’s taken"
      next={
        <>
          {chapters.map((c) => (
            <a key={c.id} href={`#guide-${c.id}`} className="group inline-flex min-h-11 items-center gap-1.5 text-[15.5px] font-semibold text-evergreen-700 hover:text-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
              {c.title}
            </a>
          ))}
          {nextLink(next)}
        </>
      }
    >
      {taken && <p className="font-display text-[26px] font-semibold leading-snug text-label-primary sm:text-[30px]">{taken}</p>}
      {(taking || stopping) && (
        <div className={`grid gap-x-12 gap-y-8 md:grid-cols-2 ${taken ? "mt-7 border-t border-separator pt-7" : ""}`}>
          {taking && (
            <div>
              <Sub>Starting and adjusting</Sub>
              <p className="hp-reading mt-2 text-label-secondary">{taking}</p>
            </div>
          )}
          {stopping && (
            <div>
              <Sub>Stopping</Sub>
              <p className="hp-reading mt-2 text-label-secondary">{stopping}</p>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// How it compares (and how it works, for medicines); related approaches

function FamilyChips({ name, family }: { name: string; family: { label: string; members: RelatedTreatment[] } }) {
  return (
    <div>
      <Sub>
        Its family: {family.label} <span className="font-normal text-label-tertiary">· {family.members.length + 1} on HeyPsych</span>
      </Sub>
      <ul className="mt-4 flex flex-wrap gap-2">
        <li className="inline-flex min-h-10 items-center rounded-full bg-evergreen-800 px-4 text-[15px] font-semibold text-white">{name}</li>
        {family.members.slice(0, 11).map((m) => (
          <li key={m.slug}>
            <Link href={`/treatments/${m.slug}`} className="inline-flex min-h-10 items-center rounded-full bg-canvas px-4 text-[15px] font-medium text-label-primary ring-1 ring-separator hover:bg-white hover:ring-evergreen-300">
              {m.name.replace(/\s*\([^()]*\)\s*$/, "")}
            </Link>
          </li>
        ))}
        {family.members.length > 11 && (
          <li>
            <Link href="/treatments/medications" className="inline-flex min-h-10 items-center px-2 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
              All {family.members.length + 1}
            </Link>
          </li>
        )}
      </ul>
    </div>
  );
}

export function ComparePanel({
  title,
  name,
  mechanism,
  family,
  matrix,
  comparedFor,
  basis,
  compareHref,
  curated,
  related = [],
  alongside = [],
  next = null,
}: {
  title: string;
  name: string;
  /** Medicines: how it works, in the record's words. */
  mechanism?: string | null;
  family?: { label: string; members: RelatedTreatment[] } | null;
  matrix: Matrix | null;
  comparedFor: string | null;
  /** The guideline basis of the usual first choices shown (src/domains/treatments/first-choices.ts). */
  basis: { text: string; sources: GuidelineSource[] } | null;
  compareHref: string;
  curated: { slug: string; name: string }[];
  related?: RelatedTreatment[];
  alongside?: string[];
  next?: NextPathway;
}) {
  if (!matrix && !mechanism && !family && related.length === 0 && alongside.length === 0 && curated.length === 0) return null;
  return (
    <Panel
      title={title}
      next={
        <>
          <NextLink href={compareHref}>Compare {name} side by side</NextLink>
          {curated.map((c) => (
            <NextLink key={c.slug} href={`/treatments/compare/${c.slug}`}>
              {c.name}
            </NextLink>
          ))}
          {nextLink(next)}
        </>
      }
    >
      {(mechanism || family) && (
        <div className={`mb-11 grid gap-x-12 gap-y-9 ${mechanism && family ? "xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : ""}`}>
          {mechanism && (
            <div>
              <Sub>How it works</Sub>
              <p className="hp-reading mt-2 text-label-secondary">{mechanism}</p>
            </div>
          )}
          {family && <FamilyChips name={name} family={family} />}
        </div>
      )}
      {matrix && (
        <div>
          {comparedFor && <Sub>Beside the usual first choices for {inSentence(comparedFor)}</Sub>}
          {basis && (
            <p className="mt-1.5 max-w-[48rem] text-[15px] leading-relaxed text-label-secondary">
              {basis.text}{" "}
              {basis.sources.map((s, i) => (
                <span key={s.url}>
                  <a href={s.url} rel="noopener noreferrer" target="_blank" className="hp-link">
                    {s.label}
                  </a>
                  {i < basis.sources.length - 1 ? "; " : "."}
                </span>
              ))}
            </p>
          )}
          <div className="mt-5">
            <ComparisonMatrix caption={matrix.caption} columns={matrix.columns} rows={matrix.rows} note={matrix.note} />
          </div>
        </div>
      )}
      {(related.length > 0 || alongside.length > 0) && (
        <div className={`grid gap-x-14 gap-y-10 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] ${matrix ? "mt-12" : ""}`}>
          {related.length > 0 && (
            <div>
              <Sub>Other approaches for {comparedFor ? inSentence(comparedFor) : "the same conditions"}</Sub>
              <ul className="mt-3 border-t border-separator">
                {related.map((r) => (
                  <li key={r.slug} className="border-b border-separator py-3.5">
                    <Link href={`/treatments/${r.slug}`} className="text-[16.5px] font-semibold text-label-primary underline decoration-separator-opaque underline-offset-4 hover:decoration-evergreen-700">
                      {r.name}
                    </Link>
                    {r.summary && <p className="mt-1 text-[15px] leading-relaxed text-label-secondary">{r.summary}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {alongside.length > 0 && (
            <div>
              <Sub>Often combined with</Sub>
              <Items items={alongside} tone="calm" />
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Questions to ask

export function QuestionsList({ questions }: { questions: BriefQuestion[] }) {
  return (
    <ol className="grid max-w-[54rem] gap-0 border-t border-separator">
      {questions.map((q, i) => (
        <li key={q.text} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 border-b border-separator py-5">
          <span aria-hidden className="hp-figures font-display text-[24px] font-semibold leading-none text-evergreen-700">
            {i + 1}
          </span>
          <div>
            <p className="text-[17px] font-semibold leading-snug text-label-primary">{q.text}</p>
            {q.basis && <p className="mt-1.5 text-[15px] leading-relaxed text-label-secondary">{q.basis}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function QuestionsPanel({ kind, questions, save }: { kind: TreatmentKind; questions: BriefQuestion[]; save: React.ReactNode }) {
  if (questions.length === 0) return null;
  return (
    <Panel title={`Questions to ask ${clinicianFor(kind)}`} intro="Each comes from something in this guide; the line under it says what." next={save ?? undefined}>
      <QuestionsList questions={questions} />
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Therapies, procedures and complementary approaches

export function SessionsPanel({ name, kind, mechanism, course, next }: { name: string; kind: TreatmentKind; mechanism: string | null; course: CourseModel | null; next: NextPathway }) {
  if (!course && !mechanism) return null;
  const research = kind === "procedure" || kind === "investigational";
  return (
    <Panel title="What happens" intro={mechanism} next={nextLink(next)}>
      {course && course.steps.length >= 2 && (
        <div>
          <Sub>{research ? "How it is done" : "How a course usually runs"}</Sub>
          <div className="mt-6">
            <Pathway steps={course.steps} label={`How a course of ${name} usually runs`} columns={course.steps.length > 4 ? 3 : course.steps.length} />
          </div>
        </div>
      )}
    </Panel>
  );
}

export function AsksPanel({ course, participation, next }: { course: CourseModel | null; participation: ParticipationModel | null; next: NextPathway }) {
  const total = course?.total ?? null;
  const has = total || (participation && (participation.between.length || participation.suits.length || participation.limitation));
  if (!has) return null;
  return (
    <Panel title="What it asks of you" intro={participation?.limitation} next={nextLink(next)}>
      {total && (
        <div className="mb-10 border-y border-separator py-5">
          <p className="text-[13.5px] font-semibold text-label-tertiary">In all</p>
          <p className="hp-figures mt-1 font-display text-[26px] font-semibold leading-tight text-label-primary sm:text-[30px]">{total}</p>
        </div>
      )}
      {participation && (participation.between.length > 0 || participation.suits.length > 0) && (
        <div className="grid gap-x-14 gap-y-10 xl:grid-cols-2">
          {participation.between.length > 0 && (
            <div>
              <Sub>Between sessions</Sub>
              <Items items={participation.between} tone="calm" />
            </div>
          )}
          {participation.suits.length > 0 && (
            <div>
              <Sub>It tends to suit</Sub>
              <Items items={participation.suits} />
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

export function HardPanel({ overall, risks, next }: { overall: string | null; risks: RisksModel; next: NextPathway }) {
  const { tiers, serious, contraindications } = risks;
  if (!tiers.length && !serious.length && !contraindications.absolute.length && !contraindications.relative.length) return null;
  return (
    <Panel title="What can be hard" intro={overall} next={nextLink(next)}>
      {tiers.length > 0 && (
        <ol className="grid gap-x-8 gap-y-6 md:grid-cols-3">
          {tiers.map((tier) => (
            <li key={tier.id} className="border-t-2 border-separator-opaque pt-4">
              <p className="text-[13.5px] font-semibold text-label-tertiary">{tier.label}</p>
              <ul className="mt-2 space-y-2">
                {tier.items.map((i) => (
                  <li key={i} className="text-[16.5px] leading-snug text-label-primary">
                    {i}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
      {(serious.length > 0 || contraindications.absolute.length > 0 || contraindications.relative.length > 0) && (
        <div className={`grid gap-x-14 gap-y-10 xl:grid-cols-2 ${tiers.length ? "mt-12" : ""}`}>
          {serious.length > 0 && (
            <div>
              <Sub>Worth knowing</Sub>
              <Items items={serious.map((w) => (w.detail ? `${w.headline}. ${w.detail}` : w.headline))} />
            </div>
          )}
          {(contraindications.absolute.length > 0 || contraindications.relative.length > 0) && (
            <div>
              {contraindications.absolute.length > 0 && (
                <>
                  <Sub>Usually not started when</Sub>
                  <Items items={contraindications.absolute} />
                </>
              )}
              {contraindications.relative.length > 0 && (
                <>
                  <Sub className={contraindications.absolute.length ? "mt-7" : ""}>May need adapting when</Sub>
                  <Items items={contraindications.relative} />
                </>
              )}
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

export function ProvidersPanel({ kind, providers, screening, questions, next }: { kind: TreatmentKind; providers: ProvidersModel | null; screening: string[]; questions: BriefQuestion[]; next: NextPathway }) {
  if (!providers && screening.length === 0 && questions.length === 0) return null;
  const therapyLike = kind === "therapy" || kind === "complementary";
  return (
    <Panel
      title="Who provides it"
      intro={providers?.note ?? null}
      next={
        <>
          <NextLink href="/find-support" primary>
            {therapyLike ? "Find a therapist" : "Find care"}
          </NextLink>
          {nextLink(next)}
        </>
      }
    >
      <div className="grid gap-x-14 gap-y-10 xl:grid-cols-2">
        {providers && providers.practitioners.length > 0 && (
          <div>
            <Sub>Who offers it</Sub>
            <Items items={providers.practitioners} />
          </div>
        )}
        {providers?.settings.length || screening.length ? (
          <div className="space-y-9">
            {providers && providers.settings.length > 0 && (
              <div>
                <Sub>Where</Sub>
                <Items items={providers.settings} />
              </div>
            )}
            {screening.length > 0 && (
              <div>
                <Sub>Before starting</Sub>
                <Items items={screening} />
              </div>
            )}
          </div>
        ) : null}
      </div>
      {questions.length > 0 && (
        <div className="mt-12">
          <Sub>Questions to ask {therapyLike ? "a therapist" : "the clinic"} before starting</Sub>
          <div className="mt-4">
            <QuestionsList questions={questions} />
          </div>
        </div>
      )}
    </Panel>
  );
}

export function EvidencePanel({ evidence, sourceCount, next }: { evidence: EvidenceModel | null; sourceCount: number; next: NextPathway }) {
  if (!evidence) return null;
  const { level, support, studies, limitations, efficacy, placeInCare } = evidence;
  return (
    <Panel
      title="Evidence and limits"
      next={
        <>
          {sourceCount > 0 && (
            <a href="#guide-sources" className="group inline-flex min-h-11 items-center gap-1.5 text-[15.5px] font-semibold text-evergreen-700 hover:text-evergreen-900">
              Sources ({sourceCount})
            </a>
          )}
          {nextLink(next)}
        </>
      }
    >
      <div className="grid gap-x-14 gap-y-10 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-8">
          {level && (
            <div>
              <Sub>What the research shows</Sub>
              <p className="mt-2 font-display text-[23px] leading-snug text-label-primary sm:text-[26px]">{level}</p>
              {support && <p className="hp-reading mt-3 text-label-secondary">{support}</p>}
            </div>
          )}
          {!level && efficacy?.text && (
            <div>
              <Sub>How well it works</Sub>
              <p className="hp-reading mt-2 text-label-secondary">{efficacy.text}</p>
            </div>
          )}
          {!level && placeInCare && (
            <div>
              <Sub>Where it fits in care</Sub>
              <p className="hp-reading mt-2 text-label-secondary">{placeInCare}</p>
            </div>
          )}
          {studies.length > 0 && (
            <div>
              <Sub>Studies the record cites</Sub>
              <ul className="mt-3 space-y-2.5">
                {studies.map((s) => (
                  <li key={s} className="text-[15px] leading-relaxed text-label-secondary">
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {limitations && (
          <div className="self-start border-l-2 border-caution-300 pl-5">
            <Sub>Limits</Sub>
            <p className="mt-2 text-[16px] leading-relaxed text-label-primary">{limitations}</p>
          </div>
        )}
      </div>
    </Panel>
  );
}
