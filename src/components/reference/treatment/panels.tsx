/**
 * The pathway panels of a treatment reference. Each is one heading, a short
 * explanation, one visual built from the record and one next step, and each
 * returns null when the record has nothing for it, so a sparse record simply
 * has fewer pathways instead of empty ones.
 */

import Link from "next/link";
import { Check, Phone } from "lucide-react";
import type { ConditionUse, Situation } from "@/domains/treatments/experience/model";
import {
  isDrugLike,
  rateOf,
  sentences,
  conditionLabel,
  type CourseModel,
  type EvidenceModel,
  type ParticipationModel,
  type ProvidersModel,
  type RisksModel,
  type TimelineModel,
  type TreatmentKind,
  type UseGroups,
} from "@/domains/visual/treatment-visuals";
import type { RelatedTreatment } from "@/domains/visual/treatment-relations";
import type { Matrix, Stage } from "@/domains/visual/schema";
import type { BriefQuestion } from "@/domains/path/questions";
import { Timeline } from "@/components/visual/Timeline";
import { RateList } from "@/components/visual/RateList";
import { Pathway } from "@/components/visual/Pathway";
import { ComparisonMatrix } from "@/components/visual/ComparisonMatrix";
import { Items, NextLink, Panel, PathLink, Sub } from "./parts";

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const count = (n: number, noun: string) => `${n <= 10 ? WORDS[n] : n} ${noun}${n === 1 ? "" : "s"}`;
/** A condition name inside a sentence: "major depressive disorder", but "PTSD" and "OCD" stay. */
const inSentence = (name: string) => {
  const n = conditionLabel(name);
  return /^[A-Z]{2,}\b/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1);
};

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

// ---------------------------------------------------------------------------
// What it's for

function UseList({ title, uses, approved = false, quiet = false }: { title: string; uses: ConditionUse[]; approved?: boolean; quiet?: boolean }) {
  return (
    <div>
      <Sub>
        {title} <span className="font-normal text-label-tertiary">· {uses.length}</span>
      </Sub>
      <ul className="mt-3 border-t border-separator">
        {uses.map((u) => (
          <li key={u.slug + u.name} className="flex gap-3 border-b border-separator py-3.5">
            {approved ? <Check aria-hidden className="mt-1 h-4 w-4 shrink-0 text-evergreen-700" /> : <span aria-hidden className={`mt-[0.55em] h-2 w-2 shrink-0 rounded-full ${quiet ? "ring-[1.5px] ring-label-tertiary" : "bg-evergreen-600"}`} />}
            <div className="min-w-0">
              {u.hasPage ? (
                <Link href={`/conditions/${u.slug}`} className="text-[16.5px] font-semibold leading-snug text-label-primary underline decoration-separator-opaque underline-offset-4 hover:decoration-evergreen-700">
                  {conditionLabel(u.name)}
                </Link>
              ) : (
                <p className="text-[16.5px] font-semibold leading-snug text-label-primary">{conditionLabel(u.name)}</p>
              )}
              {u.context && <p className="mt-1 text-[15px] leading-relaxed text-label-secondary">{sentences(u.context, 2)}</p>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function UsesPanel({ groups, kind, name, outcomes = [] }: { groups: UseGroups; kind: TreatmentKind; name: string; outcomes?: Stage[] }) {
  const total = groups.main.length + groups.other.length + groups.extra.length;
  if (total === 0 && outcomes.length === 0) return null;
  const drug = isDrugLike(kind);
  const therapyLike = kind === "therapy" || kind === "complementary";
  const intro =
    drug && groups.approved
      ? `The FDA has approved ${/^[A-Z][a-z]+$/.test(name) ? name.toLowerCase() : name} for ${count(groups.main.length, "condition")}.${groups.extra.length ? " Prescribers also use it off-label, for conditions it is not approved for; that is common and legal." : ""}`
      : drug && groups.main.length === 0 && groups.extra.length
        ? "In mental health care it is used off-label, for conditions it is not approved for; that is common and legal."
        : null;
  const first = [...groups.main, ...groups.other].find((u) => u.hasPage);
  return (
    <Panel title="What it’s for" intro={intro} next={first ? <NextLink href={`/conditions/${first.slug}`}>About {inSentence(first.name)}</NextLink> : <PathLink to={drug ? "risks" : "sessions"}>{drug ? "Side effects and risks" : "What happens"}</PathLink>}>
      {total > 0 && (
        <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
          {groups.main.length > 0 && <UseList title={drug && groups.approved ? "FDA-approved for" : therapyLike ? "Commonly used for" : "Used for"} uses={groups.main} approved={drug && groups.approved} />}
          {(groups.other.length > 0 || groups.extra.length > 0) && (
            <div className="space-y-10">
              {groups.other.length > 0 && <UseList title="Also used for" uses={groups.other} />}
              {groups.extra.length > 0 && <UseList title={drug ? "Off-label" : "Also used for"} uses={groups.extra} quiet />}
            </div>
          )}
        </div>
      )}
      {outcomes.length > 0 && (
        <div className={total > 0 ? "mt-14" : ""}>
          <Sub>What can change over a course</Sub>
          <div className="mt-6">
            <Timeline stages={outcomes} label={`What can change over a course of ${name}`} tone="evergreen" />
          </div>
        </div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// How it works (medicines, supplements)

export function HowItWorksPanel({
  name,
  mechanism,
  placeInCare,
  family,
  facts,
  compareHref,
}: {
  name: string;
  mechanism: string | null;
  placeInCare: string | null;
  family: { label: string; members: RelatedTreatment[] } | null;
  /** Supplements: what it is and where it comes from. */
  facts: { label: string; value: string }[];
  compareHref: string | null;
}) {
  if (!mechanism && !placeInCare && !family && facts.length === 0) return null;
  return (
    <Panel title="How it works" intro={mechanism} next={compareHref && family ? <NextLink href={compareHref}>Compare it with another of the {family.label}</NextLink> : <PathLink to="expect">What to expect</PathLink>}>
      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {family && (
          <div>
            <Sub>
              One of the {family.label} <span className="font-normal text-label-tertiary">· {family.members.length + 1} on HeyPsych</span>
            </Sub>
            <ul className="mt-4 flex flex-wrap gap-2">
              <li className="inline-flex min-h-10 items-center rounded-full bg-evergreen-800 px-4 text-[15px] font-semibold text-white">{name}</li>
              {family.members.slice(0, 14).map((m) => (
                <li key={m.slug}>
                  <Link href={`/treatments/${m.slug}`} className="inline-flex min-h-10 items-center rounded-full bg-white px-4 text-[15px] font-medium text-label-primary ring-1 ring-separator hover:ring-evergreen-300">
                    {m.name.replace(/\s*\([^()]*\)\s*$/, "")}
                  </Link>
                </li>
              ))}
              {family.members.length > 14 && (
                <li>
                  <Link href={`/treatments/medications`} className="inline-flex min-h-10 items-center px-2 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
                    All {family.members.length + 1}
                  </Link>
                </li>
              )}
            </ul>
          </div>
        )}
        {facts.length > 0 && (
          <dl className="grid gap-5">
            {facts.map((f) => (
              <div key={f.label}>
                <dt className="hp-subheading">{f.label}</dt>
                <dd className="mt-1 text-[16px] leading-relaxed text-label-secondary">{f.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {placeInCare && (
          <div>
            <Sub>Where it fits in care</Sub>
            <p className="hp-reading mt-3 text-label-secondary">{placeInCare}</p>
          </div>
        )}
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// What to expect (medicines, supplements)

export function ExpectPanel({ name, timeline, notes, taking, stopping }: { name: string; timeline: TimelineModel; notes: { label: string | null; text: string }[]; taking: string | null; stopping: string | null }) {
  const hasTimeline = timeline.stages.length >= 2;
  if (!hasTimeline && notes.length === 0 && !timeline.intro && !taking && !stopping) return null;
  return (
    <Panel title="What to expect" intro={timeline.intro} next={<PathLink to="risks">Side effects and risks</PathLink>}>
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
      ) : null}
      {(taking || stopping) && (
        <div className={`grid gap-x-14 gap-y-8 sm:grid-cols-2 ${hasTimeline || notes.length ? "mt-14 border-t border-separator pt-8" : ""}`}>
          {taking && (
            <div>
              <Sub>Taking it</Sub>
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
// Side effects and risks

function SituationList({ situations }: { situations: Situation[] }) {
  return (
    <ul className="mt-3 border-t border-separator">
      {situations.map((s) => (
        <li key={s.id} className="border-b border-separator">
          <details className="group">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[16px] font-medium text-label-primary [&::-webkit-details-marker]:hidden">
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

export function RisksPanel({
  kind,
  name,
  risks,
  boxed,
  situations,
  summary,
}: {
  kind: TreatmentKind;
  name: string;
  risks: RisksModel;
  /** The boxed warning, official wording. */
  boxed: string | null;
  situations: Situation[];
  summary: string | null;
}) {
  const { common, tiers, serious, monitoring, doNotCombine, contraindications } = risks;
  const anything = common.length || tiers.length || serious.length || monitoring.length || doNotCombine.length || contraindications.absolute.length || contraindications.relative.length || situations.length || boxed;
  if (!anything) return null;
  const medicine = kind === "medication" || kind === "supplement";
  return (
    <Panel title="Side effects and risks" intro={summary} next={<PathLink to={medicine ? "questions" : "providers"}>{medicine ? "Questions to ask" : "Who provides it"}</PathLink>}>
      {boxed && (
        <div className="mb-12 max-w-[54rem] rounded-[22px] bg-caution-50 px-6 py-5 ring-1 ring-caution-200">
          <Sub>Boxed warning</Sub>
          <p className="mt-2 text-[16px] leading-relaxed text-label-primary">{boxed}</p>
        </div>
      )}

      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
        {common.length > 0 && (
          <div>
            <Sub>Common side effects</Sub>
            <div className="mt-3">
              <RateList
                label={`Common side effects of ${name}`}
                items={common.map((e, i) => {
                  const r = rateOf(e.incidence);
                  return { id: `se-${i}`, label: e.effect, low: r.low, high: r.high, text: r.text };
                })}
                caption="From clinical studies, as the record states them. Rates describe groups of people, not what will happen to any one person."
              />
            </div>
          </div>
        )}
        {tiers.length > 0 && (
          <div>
            <Sub>Side effects</Sub>
            <dl className="mt-3 border-t border-separator">
              {tiers.map((tier) => (
                <div key={tier.id} className="grid gap-1 border-b border-separator py-3.5 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-4">
                  <dt className="text-[14px] font-semibold text-label-tertiary sm:pt-0.5">{tier.label}</dt>
                  <dd className="text-[16px] leading-relaxed text-label-primary">{tier.items.join(" · ")}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {serious.length > 0 && (
          <div>
            <Sub>Serious risks</Sub>
            <ul className="mt-3 grid gap-3.5">
              {serious.map((w) => (
                <li key={w.headline} className="flex gap-3">
                  <span aria-hidden className="mt-[0.55em] h-2 w-2 shrink-0 rounded-full bg-terracotta-500" />
                  <p className="text-[16px] leading-relaxed text-label-primary">
                    <span className="font-semibold">{w.headline}</span>
                    {w.detail && <span className="text-label-secondary">. {w.detail}</span>}
                  </p>
                </li>
              ))}
            </ul>
            {risks.suicideRisk && (
              <p className="mt-5 flex items-center gap-2.5 rounded-[16px] bg-terracotta-50 px-4 py-3 text-[15px] font-medium text-label-primary">
                <Phone aria-hidden className="h-4 w-4 shrink-0 text-terracotta-700" />
                <span>
                  Thoughts of suicide? Call or text{" "}
                  <a href="tel:988" className="font-semibold underline underline-offset-4">
                    988
                  </a>
                  , any time (US).
                </span>
              </p>
            )}
          </div>
        )}

        {(contraindications.absolute.length > 0 || contraindications.relative.length > 0) && (
          <div>
            {contraindications.absolute.length > 0 && (
              <>
                <Sub>Usually not used when</Sub>
                <Items items={contraindications.absolute} />
              </>
            )}
            {contraindications.relative.length > 0 && (
              <>
                <Sub className={contraindications.absolute.length ? "mt-7" : ""}>May need extra care when</Sub>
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

        {(doNotCombine.length > 0 || situations.length > 0) && (
          <div className="space-y-10">
            {doNotCombine.length > 0 && (
              <div>
                <Sub>Not taken together with</Sub>
                <Items items={doNotCombine} />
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
// How it compares

export function ComparePanel({ name, matrix, comparedFor, compareHref, curated, related = [], alongside = [] }: { name: string; matrix: Matrix | null; comparedFor: string | null; compareHref: string; curated: { slug: string; name: string }[]; related?: RelatedTreatment[]; alongside?: string[] }) {
  if (!matrix && related.length === 0 && alongside.length === 0 && curated.length === 0) return null;
  const titled = related.length > 0 || alongside.length > 0 ? "Related approaches" : "How it compares";
  return (
    <Panel
      title={titled}
      intro={matrix && comparedFor ? `${name} beside the usual first choices for ${inSentence(comparedFor)}, on what each treatment’s record holds. A comparison, not a recommendation: the right one depends on the person.` : null}
      next={
        <>
          <NextLink href={compareHref}>Compare two treatments side by side</NextLink>
          {curated.map((c) => (
            <NextLink key={c.slug} href={`/treatments/compare/${c.slug}`}>
              {c.name}
            </NextLink>
          ))}
        </>
      }
    >
      {matrix && <ComparisonMatrix caption={matrix.caption} columns={matrix.columns} rows={matrix.rows} note={matrix.note} />}
      {(related.length > 0 || alongside.length > 0) && (
        <div className={`grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] ${matrix ? "mt-14" : ""}`}>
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
            <p className="text-[17.5px] font-semibold leading-snug text-label-primary">{q.text}</p>
            {q.basis && <p className="mt-1.5 text-[15px] leading-relaxed text-label-secondary">{q.basis}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function QuestionsPanel({ kind, questions, save }: { kind: TreatmentKind; questions: BriefQuestion[]; save: React.ReactNode }) {
  if (questions.length === 0) return null;
  const who = kind === "medication" ? "your prescriber" : clinicianFor(kind);
  const care = kind === "medication" ? { href: "/psychiatrists", label: "Find a psychiatrist" } : { href: "/find-support", label: "Find care" };
  return (
    <Panel title={`Questions to ask ${who}`} intro="Each comes from something in this guide; the line under it says what." next={<>{save}<NextLink href={care.href}>{care.label}</NextLink></>}>
      <QuestionsList questions={questions} />
    </Panel>
  );
}

// ---------------------------------------------------------------------------
// Therapies, procedures and complementary approaches

/** "12–20 sessions standard" → ["12–20 sessions", "standard"], so the figure reads large. */
function splitFigure(text: string): [string, string | null] {
  const m = text.match(/^((?:about |approx\.? |up to |~)?\d[\d.,]*(?:\s*(?:–|-|to)\s*\d[\d.,]*)?\+?\s*(?:sessions?|weeks?|months?|hours?|minutes?|days?|visits?))\b[,;]?\s*(.*)$/i);
  if (m) return [m[1], m[2] ? m[2] : null];
  // "Weekly sessions, sometimes biweekly for intensive care" → "Weekly sessions" + the qualifier.
  const at = text.search(/[,;(]/);
  if (at > 2 && at <= 28) return [text.slice(0, at).trim(), text.slice(at + 1).replace(/\)$/, "").trim() || null];
  return [text, null];
}

export function SessionsPanel({ name, kind, mechanism, course }: { name: string; kind: TreatmentKind; mechanism: string | null; course: CourseModel | null }) {
  if (!course && !mechanism) return null;
  const meta = course ? [course.frequency, course.length, course.sessionLength ? `${course.sessionLength} each` : null].filter(Boolean).join(" · ") : null;
  return (
    <Panel title="What happens" intro={mechanism} next={<PathLink to={kind === "procedure" || kind === "investigational" ? "risks" : "asks"}>{kind === "procedure" || kind === "investigational" ? "Side effects and risks" : "What it asks of you"}</PathLink>}>
      {course && course.steps.length >= 2 && (
        <div>
          <Sub>How a course usually runs</Sub>
          {meta && <p className="mt-1 text-[15px] text-label-secondary">{meta}</p>}
          <div className="mt-7">
            <Pathway steps={course.steps} label={`How a course of ${name} usually runs`} columns={course.steps.length > 4 ? 3 : course.steps.length} />
          </div>
        </div>
      )}
      {course && course.session.length >= 2 && (
        <div className={course.steps.length >= 2 ? "mt-14" : ""}>
          <Sub>In each session</Sub>
          <ol className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-3">
            {course.session.map((s) => (
              <li key={s.id} className="border-t-2 border-evergreen-200 pt-4">
                <p className="text-[13.5px] font-semibold text-evergreen-700">{s.title}</p>
                <p className="mt-1 text-[16px] leading-relaxed text-label-primary">{s.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      )}
      {course && course.formats.length > 0 && (
        <p className="mt-10 text-[15.5px] text-label-secondary">
          <span className="font-semibold text-label-primary">Ways it is offered: </span>
          {course.formats.join(" · ")}
        </p>
      )}
    </Panel>
  );
}

export function AsksPanel({ course, participation }: { course: CourseModel | null; participation: ParticipationModel | null }) {
  const figures: [string, string][] = course
    ? ([["A course", course.length], ["Each session", course.sessionLength], ["How often", course.frequency], ["In all", course.total]] as [string, string | null][]).filter((f): f is [string, string] => Boolean(f[1]))
    : [];
  if (figures.length === 0 && !participation) return null;
  return (
    <Panel title="What it asks of you" intro={participation?.limitation} next={<PathLink to="hard">What can be hard</PathLink>}>
      {figures.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-8 border-y border-separator py-7 lg:grid-cols-4">
          {figures.map(([label, value]) => {
            const [figure, rest] = splitFigure(value);
            return (
              <div key={label}>
                <dt className="text-[13.5px] font-semibold text-label-tertiary">{label}</dt>
                <dd className="mt-1.5">
                  <span className="hp-figures block font-display text-[26px] font-semibold leading-tight text-label-primary sm:text-[30px]">{figure}</span>
                  {rest && <span className="mt-1 block text-[14.5px] leading-snug text-label-secondary">{rest}</span>}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
      {participation && (participation.between.length > 0 || participation.suits.length > 0) && (
        <div className="mt-12 grid gap-x-14 gap-y-10 lg:grid-cols-2">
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

export function HardPanel({ overall, risks }: { overall: string | null; risks: RisksModel }) {
  const { tiers, serious, contraindications } = risks;
  if (!tiers.length && !serious.length && !contraindications.absolute.length && !contraindications.relative.length) return null;
  return (
    <Panel title="What can be hard" intro={overall} next={<PathLink to="providers">Who provides it</PathLink>}>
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
        <div className={`grid gap-x-14 gap-y-10 lg:grid-cols-2 ${tiers.length ? "mt-12" : ""}`}>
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

export function ProvidersPanel({ kind, providers, screening, questions }: { kind: TreatmentKind; providers: ProvidersModel | null; screening: string[]; questions: BriefQuestion[] }) {
  if (!providers && screening.length === 0 && questions.length === 0) return null;
  const therapyLike = kind === "therapy" || kind === "complementary";
  return (
    <Panel
      title="Who provides it"
      intro={providers?.note ?? null}
      next={<NextLink href="/find-support" primary>{therapyLike ? "Find a therapist" : "Find care"}</NextLink>}
    >
      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
        {providers && providers.practitioners.length > 0 && (
          <div>
            <Sub>Who offers it</Sub>
            <Items items={providers.practitioners} />
          </div>
        )}
        {(providers?.settings.length || screening.length) ? (
          <div className="space-y-10">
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
        <div className="mt-14">
          <Sub>Questions to ask {therapyLike ? "a therapist" : "the clinic"} before starting</Sub>
          <div className="mt-4">
            <QuestionsList questions={questions} />
          </div>
        </div>
      )}
    </Panel>
  );
}

export function EvidencePanel({ evidence, sourceCount }: { evidence: EvidenceModel | null; sourceCount: number }) {
  if (!evidence) return null;
  const { level, support, studies, limitations, efficacy, placeInCare } = evidence;
  return (
    <Panel title="Evidence and limits" next={sourceCount > 0 ? <a href="#guide-sources" className="group inline-flex min-h-11 items-center gap-1.5 text-[15.5px] font-semibold text-evergreen-700 hover:text-evergreen-900">Sources ({sourceCount})</a> : undefined}>
      <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-8">
          {level && (
            <div>
              <Sub>What the research shows</Sub>
              <p className="mt-2 font-display text-[24px] leading-snug text-label-primary sm:text-[28px]">{level}</p>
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

