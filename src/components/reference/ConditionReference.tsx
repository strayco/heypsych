/**
 * A condition, as a guided reference.
 *
 * The title block says what it is called and what it is, in plain words,
 * beside the subject's own picture. Then the condition in five parts, as one
 * guided sequence: what it can look like, getting assessed, treatment,
 * living with it, finding care. The guide shows every part at once (on a
 * phone too), each with a line on what it answers; each part has one
 * heading, a short explanation, one visual built from the record, one step
 * out of the page into the rest of the journey (the screener, comparing
 * treatments, apps, care), the questions people ask about it, and the next
 * part. The clinical detail (criteria, codes, differential, course,
 * references) is one intentional step away, behind its own labelled entry,
 * so a parent finding their bearings and a psychiatrist checking criteria
 * use the same page with no audience to choose. Everything shown comes from
 * the record; a part the record cannot fill is left out, never shown empty.
 */

import Link from "next/link";
import { ArrowRight, Clock, Phone } from "lucide-react";
import type { ConditionExperience as Model } from "@/domains/conditions/experience/model";
import type { TreatmentForCondition } from "@/domains/treatments/experience/treatments-for-condition";
import type { RelatedLink } from "@/domains/conditions/experience/related";
import type { ConditionFacts } from "@/domains/path";
import type { NextStep as NavigationStep } from "@/domains/navigation/types";
import type { Matrix } from "@/domains/visual/schema";
import {
  beyondTheFigures,
  frequencyFigures,
  questionsByPathway,
  type ClinicalSection,
  type EverydayTools,
  type GuideLink,
  type PathwayId,
  type Question,
  type ReviewLine,
  type Screener,
  type WhoAssesses,
} from "@/domains/visual/condition-reference";
import { assessmentSteps, lifeStages, signClusters } from "@/domains/visual/condition-visuals";
import { conditionSubject } from "@/lib/illustrations/subjects";
import { firstChoiceRule } from "@/domains/treatments/first-choices";
import { SaveToPath } from "@/components/path/SaveToPath";
import { NextStepsSection } from "@/components/navigation";
import { ClusterMap } from "@/components/visual/ClusterMap";
import { StageRail } from "@/components/visual/StageRail";
import { Pathway } from "@/components/visual/Pathway";
import { ComparisonMatrix } from "@/components/visual/ComparisonMatrix";
import { ReferenceTabs, type ReferenceTab } from "./ReferenceTabs";
import { TitleBlock } from "./condition/TitleBlock";
import { Depth, Panel, type Jump, type NextPart } from "./condition/Panel";
import { TreatmentKinds } from "./condition/TreatmentKinds";
import { EverydayToolsList } from "./condition/EverydayToolsList";
import { ClinicalDetail } from "./condition/ClinicalDetail";
import { HowCommon } from "./condition/HowCommon";

export type { RelatedLink };

interface Props {
  slug: string;
  name: string;
  experience: Model;
  /** The record's content, as written (the clinical detail gets its own linked copy). */
  content: Record<string, unknown>;
  /** The data folder the record lives in (its subject family). */
  family: string | null;
  category?: { slug: string; title: string; href: string };
  treatments: TreatmentForCondition[];
  /** The usual first choices compared on what their records hold (built on the server). */
  comparison?: Matrix | null;
  review: ReviewLine;
  who: WhoAssesses | null;
  screener: Screener | null;
  tools: EverydayTools | null;
  questions: Question[];
  clinical: ClinicalSection[];
  /** Guides whose own crosslinks name this condition, to keep learning. */
  guides?: GuideLink[];
  pathFacts?: ConditionFacts | null;
  relatedSymptoms?: { slug: string; name: string }[];
  relatedConditions?: RelatedLink[];
  confusedWith?: RelatedLink[];
  /** Curated next steps where a journey exists (Navigation V1). */
  nextSteps?: NavigationStep[];
}

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0).map((x) => x.trim()) : []);
const words = (label: string) => label.replace(/\s*&\s*/g, " and ").toLowerCase();
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

/** "a, b and c". */
function series(items: string[]): string {
  return items.length <= 2 ? items.join(" and ") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** Ages a child or teenager can be at, as the record names its stages. */
const YOUNG = /child|adolesc|teen|toddler|preschool|school|infan|early_|youth/;

function Tinted({ color, children, className = "" }: { color: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-[28px] p-5 sm:p-7 ${className}`} style={{ background: color }}>
      {children}
    </div>
  );
}

function Bullets({ items, tone = "evergreen" }: { items: string[]; tone?: "evergreen" | "terracotta" }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex gap-3 text-[16px] leading-relaxed text-label-primary">
          <span aria-hidden className={`mt-[10px] h-1.5 w-1.5 shrink-0 rounded-full ${tone === "terracotta" ? "bg-terracotta-500" : "bg-evergreen-600"}`} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function LinkList({ items }: { items: RelatedLink[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
      {items.map((r) => (
        <li key={r.name} className="text-[15.5px]">
          {r.href ? (
            <Link href={r.href} className="hp-link font-medium">
              {r.name}
            </Link>
          ) : (
            <span className="text-label-secondary">{r.name}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** One way to care, as a row people can pick. */
function CareRoute({ href, title, line, primary = false }: { href: string; title: string; line: string; primary?: boolean }) {
  return (
    <li>
      <Link
        href={href}
        className={`group flex min-h-[5.25rem] items-center justify-between gap-4 rounded-[24px] px-6 py-5 transition-[background-color,box-shadow] duration-200 motion-reduce:transition-none ${
          primary ? "bg-evergreen-800 text-white hover:bg-evergreen-900" : "bg-surface ring-1 ring-separator hover:shadow-elevated"
        }`}
      >
        <span>
          <span className={`block text-[18px] font-semibold ${primary ? "" : "text-label-primary"}`}>{title}</span>
          <span className={`mt-1 block text-[15px] ${primary ? "text-white/80" : "text-label-secondary"}`}>{line}</span>
        </span>
        <ArrowRight aria-hidden className={`h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none ${primary ? "" : "text-evergreen-700"}`} />
      </Link>
    </li>
  );
}

export function ConditionReference(props: Props) {
  const { slug, name, experience: x, content, treatments, category, family, review, who, screener, tools, questions, clinical, guides = [], pathFacts, relatedSymptoms = [], relatedConditions = [], confusedWith = [], nextSteps = [] } = props;
  const short = x.shortName && x.shortName.length < name.length ? x.shortName : null;
  const called = short ?? name;
  const subject = conditionSubject(slug, family);
  const firstChoices = firstChoiceRule(slug);
  const { tint, accent } = subject.palette;

  const aeo = (content.aeo ?? {}) as Record<string, unknown>;
  const description = (content.description ?? {}) as Record<string, unknown>;
  const overview = typeof content.description === "string" ? content.description : str(description.overview);
  // The plain-language definition first; the clinical one belongs to the clinical detail.
  const definition = str(aeo.what_is) ?? x.lede;
  // Grouped signs as a map; a record that lists its signs without groups gets one group.
  const listed = x.symptoms.length === 0 ? strings(content.symptoms) : [];
  const clusters = listed.length ? [{ id: "signs", label: "Common signs", items: listed.slice(0, 5) }] : signClusters(x, 6, 4);
  const restOfSigns = listed.length ? { signs: listed.slice(5) } : Object.fromEntries(x.symptoms.map((g) => [g.id, g.items.slice(4)]));
  const figures = frequencyFigures(x.prevalenceText, x.frequencies);
  const ages = lifeStages(content);
  const steps = assessmentSteps(content);
  const prevalence = str(content.prevalence);
  const onset = str(content.age_of_onset);
  const reactions = [...strings(content.common_reactions_to_diagnosis), ...strings(description.common_reactions_to_diagnosis), ...strings((content.lived_experience as Record<string, unknown> | undefined)?.common_reactions_to_diagnosis)];
  const crisis = /suicid|self-harm|depress/i.test(name) || /suicid/i.test(overview ?? "");
  const urgentInHelp = !!x.whenToSeekHelp && /\b(self-harm|suicid\w*|harm(?:ing)? (?:themselves|yourself|himself|herself)|in danger|urgent help|right away)\b/i.test(x.whenToSeekHelp);
  const young = ages.some((a) => YOUNG.test(a.id));
  const groups = x.symptoms.length;
  const approaches = x.approaches.map((a) => words(a.label));
  const areas = x.impact.map((i) => words(i.label));
  const livingParts = [...areas.slice(0, 2), x.selfHelp.length ? "everyday strategies" : null].filter((a): a is string => !!a);

  // Which parts the record can fill, in the guide's order.
  const has: Record<PathwayId, boolean> = {
    look: !!(x.symptoms.length || listed.length || ages.length || overview),
    assessment: steps.length > 0 || !!x.whenToSeekHelp || x.warningSigns.length > 0 || !!screener,
    treatment: !!(treatments.length || x.approaches.length),
    living: !!(x.selfHelp.length || x.impact.length || tools || reactions.length),
    care: true,
  };
  const shown = (["look", "assessment", "treatment", "living", "care"] as PathwayId[]).filter((id) => has[id]);
  // The question whose answer already opens "Finding care" is not asked again below it.
  const asked = questionsByPathway(who?.question ? questions.filter((q) => q.q !== who.question) : questions, shown);

  const labels: Record<PathwayId, string> = {
    look: "What it can look like",
    assessment: "Getting assessed",
    treatment: "Treatment",
    living: short ? `Living with ${short}` : "Living with it",
    care: "Finding care",
  };
  // What each part answers, in a line from the record.
  const teasers: Record<PathwayId, string> = {
    look: `${groups >= 2 ? `${capital(NUMBER_WORDS[groups] ?? String(groups))} groups of signs` : "The signs"}${ages.length > 1 ? ", and how they change with age" : figures.length ? ", and how common it is" : ""}`,
    assessment: screener ? `What an assessment involves, and the ${screener.name} screener` : steps.length ? "What an assessment usually involves" : "When to get checked, and by whom",
    treatment: approaches.length ? `${capital(series(approaches.slice(0, 3)))}${props.comparison ? ", and the usual first choices" : ""}` : "The treatments its records connect",
    living: livingParts.length > 0 ? capital(series(livingParts)) : "Daily life, and where support is",
    care: "Who can help, near you or online",
  };
  const part = (id: PathwayId) => ({ index: shown.indexOf(id) + 1, total: shown.length });
  const nextOf = (id: PathwayId): NextPart | null => {
    const n = shown[shown.indexOf(id) + 1];
    return n ? { id: n, label: labels[n], teaser: teasers[n] } : null;
  };
  const common = { subject: called };

  const tabs: ReferenceTab[] = [];

  // What it can look like -----------------------------------------------------
  if (has.look) {
    const jumps: Jump[] = ages.length ? [{ href: "#across-ages", label: "Across ages" }] : [];
    // The figure carries clean rates; a range, or a rate the figure cannot draw, stays a sentence.
    const sentences = [figures.length ? null : prevalence, onset].filter((t): t is string => !!t && t.length < 240);
    tabs.push({
      id: "look",
      label: labels.look,
      teaser: teasers.look,
      icon: "look",
      panel: (
        <Panel
          id="look-title"
          title={labels.look}
          part={part("look")}
          lede={
            <>
              <p>{groups >= 2 ? `Signs usually fall into ${NUMBER_WORDS[groups] ?? groups} groups, and everyone’s mix is different.` : overview ? overview : definition}</p>
              {sentences.length > 0 && <p className="mt-4">{sentences.join(" ")}</p>}
            </>
          }
          visual={
            clusters.length > 1 || listed.length > 0 ? (
              <Tinted color={tint}>
                <ClusterMap hub={short ?? "Signs"} clusters={clusters} rest={restOfSigns} unit={["sign", "signs"]} label={`How the signs of ${short ?? name} group`} />
              </Tinted>
            ) : undefined
          }
          next={screener ? { label: `Check in with the ${screener.name}`, href: screener.href } : has.assessment ? { label: "How it’s assessed", href: "#assessment", inPage: true } : null}
          secondary={clinical.length ? { label: "Clinical detail", href: "#clinical-detail", inPage: true } : null}
          jumps={jumps}
          depth={
            ages.length > 0 ? (
              <Depth id="across-ages" title="Across ages" intro={ages.length > 1 ? `How ${short ?? "it"} can show at different ages, from HeyPsych’s record.` : undefined}>
                <StageRail stages={ages} accent={accent} label={`How ${short ?? name} can show at different ages`} />
              </Depth>
            ) : undefined
          }
          questions={asked.look}
          nextPart={nextOf("look")}
          {...common}
        >
          <HowCommon figures={figures} sentence={beyondTheFigures(prevalence, figures)} sources={review.sources} accent={accent} />
        </Panel>
      ),
    });
  }

  // Getting assessed ----------------------------------------------------------
  if (has.assessment) {
    const jumps: Jump[] = [
      steps.length ? { href: "#assessment-steps", label: "What an assessment involves" } : null,
      clinical.some((s) => s.id === "cd-criteria") ? { href: "#cd-criteria", label: "Diagnostic criteria" } : null,
      clinical.some((s) => s.id === "cd-differential") ? { href: "#cd-differential", label: "Differential diagnosis" } : null,
    ].filter((j): j is Jump => !!j);
    tabs.push({
      id: "assessment",
      label: labels.assessment,
      teaser: teasers.assessment,
      icon: "assessment",
      panel: (
        <Panel
          id="assessment-title"
          title={labels.assessment}
          part={part("assessment")}
          lede={
            <>
              <p>{x.whenToSeekHelp ?? `Only a clinician can tell whether this is ${short ?? name}.`}</p>
              {x.whenToSeekHelp && <p className="mt-4 text-[16px] text-label-secondary">Only a clinician can make the diagnosis. This page helps you know what to ask about.</p>}
            </>
          }
          visual={
            steps.length > 0 ? (
              <Tinted color={tint}>
                <h3 id="assessment-steps" className="hp-subheading scroll-mt-32">
                  What an assessment usually involves
                </h3>
                <div className="mt-5">
                  <Pathway steps={steps} label={`What an assessment for ${short ?? name} usually involves`} vertical />
                </div>
              </Tinted>
            ) : undefined
          }
          next={screener ? { label: `Take the ${screener.name}`, href: screener.href } : { label: "Find someone who can assess this", href: "#care", inPage: true }}
          secondary={screener ? { label: "Find someone who can assess this", href: "#care", inPage: true } : null}
          jumps={jumps}
          after={
            <>
              {screener && (
                <p className="mt-3 max-w-[40rem] text-[14.5px] leading-relaxed text-label-secondary">
                  <span className="font-medium text-label-primary">{screener.fullName ?? screener.name}</span>
                  {screener.facts ? ` · ${screener.facts}` : ""}. Private: your answers stay in your browser. A screener does not diagnose; it gives you something specific to bring to an appointment.
                </p>
              )}
              {urgentInHelp && (
                <p className="mt-5 inline-flex max-w-[40rem] items-start gap-2.5 rounded-2xl bg-terracotta-50 px-4 py-3 text-[15px] leading-snug text-label-primary ring-1 ring-terracotta-100">
                  <Phone aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-700" />
                  <span>
                    If someone might be in danger,{" "}
                    <a href="tel:988" className="font-semibold underline decoration-terracotta-300 underline-offset-4">
                      call or text 988
                    </a>{" "}
                    (US) any time, or 911 in an emergency.
                  </span>
                </p>
              )}
              {x.warningSigns.length > 0 && (
                <div className="mt-8 max-w-[40rem]">
                  <h3 className="hp-subheading">Worth raising sooner</h3>
                  <div className="mt-3">
                    <Bullets items={x.warningSigns} tone="terracotta" />
                  </div>
                </div>
              )}
              {confusedWith.length > 0 && (
                <div className="mt-7 max-w-[40rem]">
                  <h3 className="hp-subheading">Often confused with</h3>
                  <div className="mt-2.5">
                    <LinkList items={confusedWith} />
                  </div>
                </div>
              )}
            </>
          }
          questions={asked.assessment}
          nextPart={nextOf("assessment")}
          {...common}
        />
      ),
    });
  }

  // Treatment -----------------------------------------------------------------
  if (has.treatment) {
    const jumps: Jump[] = [
      props.comparison ? { href: "#first-choices", label: "How the first choices compare" } : null,
      clinical.some((s) => s.id === "cd-treatment") ? { href: "#cd-treatment", label: "Approaches in detail" } : null,
    ].filter((j): j is Jump => !!j);
    tabs.push({
      id: "treatment",
      label: labels.treatment,
      teaser: teasers.treatment,
      icon: "treatment",
      panel: (
        <Panel
          id="treatment-title"
          title={labels.treatment}
          part={part("treatment")}
          layout="stack"
          lede={
            <p>
              {approaches.length ? `Treatment usually combines ${series(approaches)}.` : "These are the treatments HeyPsych’s records connect to it."} The right mix depends on the person and what matters to them, and is worked out with a clinician.
            </p>
          }
          visual={
            props.comparison ? (
              <div>
                <h3 id="first-choices" className="hp-heading scroll-mt-32">
                  How the usual first choices compare
                </h3>
                {firstChoices && (
                  // Which guidelines the examples come from, for whom, and that the order is not a ranking.
                  <p className="mt-3 max-w-[46rem] text-[14.5px] leading-relaxed text-label-secondary">
                    {firstChoices.basis}{" "}
                    <span className="text-label-tertiary">
                      Sources:{" "}
                      {firstChoices.sources.map((src, i) => (
                        <span key={src.url}>
                          {i > 0 ? ", " : ""}
                          <a href={src.url} target="_blank" rel="noopener noreferrer" className="hp-link">
                            {src.label}
                          </a>
                        </span>
                      ))}
                      .
                    </span>
                  </p>
                )}
                <div className="mt-6">
                  <ComparisonMatrix caption={props.comparison.caption} columns={props.comparison.columns} rows={props.comparison.rows} note={props.comparison.note} stackOnPhone />
                </div>
              </div>
            ) : treatments.length ? (
              <TreatmentKinds treatments={treatments} />
            ) : undefined
          }
          next={{ label: "Compare two treatments", href: "/treatments/compare" }}
          jumps={jumps}
          depth={
            props.comparison && treatments.length ? (
              <details id="treatment-kinds" className="group scroll-mt-32 rounded-[24px] bg-surface ring-1 ring-separator">
                <summary className="flex min-h-[4.5rem] cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent sm:px-7 [&::-webkit-details-marker]:hidden">
                  <span>
                    <span className="hp-heading block text-[22px] sm:text-[26px]">Every treatment, by kind</span>
                    <span className="mt-1 block text-[15px] text-label-secondary">
                      The {treatments.length} treatments HeyPsych’s records connect to {called}, each with its own page.
                    </span>
                  </span>
                  <ArrowRight aria-hidden className="h-5 w-5 shrink-0 rotate-90 text-evergreen-700 transition-transform duration-200 group-open:-rotate-90 motion-reduce:transition-none" />
                </summary>
                <div className="border-t border-separator px-6 pb-7 pt-6 sm:px-7">
                  <TreatmentKinds treatments={treatments} />
                </div>
              </details>
            ) : undefined
          }
          questions={asked.treatment}
          nextPart={nextOf("treatment")}
          {...common}
        />
      ),
    });
  }

  // Living with it ------------------------------------------------------------
  if (has.living) {
    const jumps: Jump[] = [
      x.selfHelp.length ? { href: "#strategies", label: "Everyday strategies" } : null,
      tools ? { href: "#tools", label: "Apps and coaching" } : null,
      reactions.length ? { href: "#after-diagnosis", label: "After a diagnosis" } : null,
      { href: "#supporting", label: "Supporting someone" },
    ].filter((j): j is Jump => !!j);
    tabs.push({
      id: "living",
      label: labels.living,
      teaser: teasers.living,
      icon: "living",
      panel: (
        <Panel
          id="living-title"
          title={labels.living}
          part={part("living")}
          lede={
            <p>
              {areas.length ? `${short ?? "It"} can touch ${series(areas)}. ` : ""}
              {x.selfHelp.length > 0 ? "The everyday strategies below work alongside treatment, not instead of it." : areas.length ? "" : "What daily life with it involves, and where support is."}
            </p>
          }
          visual={
            x.impact.length > 0 ? (
              <Tinted color={tint}>
                <h3 className="hp-subheading">Where it can show up</h3>
                <dl className="mt-4 divide-y divide-black/[0.06]">
                  {x.impact.map((im) => (
                    <div key={im.id} className="py-3.5 first:pt-0 last:pb-0">
                      <dt className="text-[15.5px] font-semibold text-label-primary">{im.label}</dt>
                      <dd className="mt-1 text-[15.5px] leading-relaxed text-label-secondary">{im.text}</dd>
                    </div>
                  ))}
                </dl>
              </Tinted>
            ) : undefined
          }
          next={tools?.more ? { label: tools.more.label, href: tools.more.href } : { label: "Support and community", href: "/resources/support-community" }}
          jumps={jumps}
          depth={
            <>
              {x.selfHelp.length > 0 && (
                <Depth id="strategies" title="Everyday strategies">
                  <ol className="grid max-w-[60rem] gap-x-12 gap-y-4 md:grid-cols-2">
                    {x.selfHelp.map((s, i) => (
                      <li key={s} className="grid grid-cols-[2rem_minmax(0,1fr)] items-baseline text-[16.5px] leading-relaxed text-label-primary">
                        <span className="hp-figures font-display text-[20px] font-semibold text-evergreen-700">{i + 1}</span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ol>
                </Depth>
              )}
              {tools && (
                <Depth id="tools" title="Apps and coaching">
                  {/* The part's own button already leads to the whole list for this need. */}
                  <EverydayToolsList tools={tools} showMore={false} />
                </Depth>
              )}
              {reactions.length > 0 && (
                <Depth id="after-diagnosis" title="After a diagnosis" intro="What people often feel when they are first diagnosed.">
                  <div className="max-w-[46rem]">
                    <Bullets items={reactions.slice(0, 4)} />
                    {reactions.length > 4 && (
                      <details className="group mt-3">
                        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-[15px] font-semibold text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700 [&::-webkit-details-marker]:hidden">
                          <span className="group-open:hidden">{Math.min(reactions.length, 8) - 4} more</span>
                          <span className="hidden group-open:inline">Fewer</span>
                        </summary>
                        <div className="mt-3">
                          <Bullets items={reactions.slice(4, 8)} />
                        </div>
                      </details>
                    )}
                  </div>
                </Depth>
              )}
              <Depth id="supporting" title="Supporting someone">
                <p className="max-w-[44rem] text-[16.5px] leading-relaxed text-label-primary">Support is there for parents, partners and friends too: helplines, organizations and groups, including ones for families.</p>
                <Link href="/resources/support-community" className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-[15.5px] font-semibold text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                  Support and community <ArrowRight aria-hidden className="h-4 w-4" />
                </Link>
              </Depth>
            </>
          }
          questions={asked.living}
          nextPart={nextOf("living")}
          {...common}
        />
      ),
    });
  }

  // Finding care --------------------------------------------------------------
  // The destination links never carry the condition: no health interest goes into a URL.
  tabs.push({
    id: "care",
    label: labels.care,
    teaser: teasers.care,
    icon: "care",
    panel: (
      <Panel
        id="care-title"
        title={labels.care}
        part={part("care")}
        lede={<p>{who?.text ?? "A good first step is your own doctor or a psychiatrist. Other kinds of help are here too, near you or online."}</p>}
        visual={
          <div>
            <ul className="grid gap-3">
              <CareRoute href="/psychiatrists" title="Find a psychiatrist" line="Psychiatrists who assess, diagnose and prescribe, by location." primary />
              <CareRoute href="/find-support" title="Other kinds of help" line="Therapists, online care, support lines, and how to choose between them." />
              {young && <CareRoute href="/find-support/young-people" title="Help for a child or teen" line="Where to start for someone under 18, and who sees young people." />}
              <li>
                <a href="tel:988" className="group flex min-h-[5.25rem] items-center gap-4 rounded-[24px] bg-terracotta-50 px-6 py-5 ring-1 ring-terracotta-100">
                  <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-terracotta-500 text-white">
                    <Phone className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-[18px] font-semibold text-label-primary">If someone might be in danger</span>
                    <span className="mt-1 block text-[15px] text-label-secondary">Call or text 988 (US), any time, or call 911 in an emergency.</span>
                  </span>
                </a>
              </li>
            </ul>
            <p className="mt-4 px-1 text-[15px] text-label-secondary">
              Cost a worry?{" "}
              <Link href="/find-support/affordable" className="font-semibold text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                Care that costs less
              </Link>
            </p>
          </div>
        }
        depth={
          guides.length > 0 || nextSteps.length > 0 ? (
            <>
              {guides.length > 0 && (
                <Depth id="keep-reading" title="Keep reading">
                  <ul className="grid max-w-[60rem] gap-3 md:grid-cols-2">
                    {guides.map((g) => (
                      <li key={g.href}>
                        <Link href={g.href} className="group flex h-full flex-col rounded-[22px] bg-surface p-5 ring-1 ring-separator transition-shadow hover:shadow-elevated">
                          <span className="text-[13px] font-medium text-label-tertiary">Guide</span>
                          <span className="hp-subheading mt-1 group-hover:text-evergreen-800">{g.title}</span>
                          {g.description && <span className="mt-1.5 text-[15px] leading-relaxed text-label-secondary">{g.description}</span>}
                          {g.minutes && (
                            <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-[13.5px] text-label-tertiary">
                              <Clock aria-hidden className="h-3.5 w-3.5" /> {g.minutes} min read
                            </span>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Depth>
              )}
              {nextSteps.length > 0 && <NextStepsSection steps={nextSteps} heading="Next steps" audience="patient" maxSteps={6} sourceType="condition" sourceSlug={slug} />}
            </>
          ) : undefined
        }
        questions={asked.care}
        {...common}
      >
        {who?.question && <p className="mt-3 text-[14px] text-label-tertiary">From the answer to “{who.question}” in this guide.</p>}
        {pathFacts && (
          <div className="mt-8 max-w-[40rem] border-t border-separator pt-6">
            <p className="text-[15px] text-label-secondary">Getting ready for an appointment?</p>
            <SaveToPath kind="condition" slug={slug} name={name} facts={pathFacts} relatedSymptoms={relatedSymptoms.map((s) => s.slug)} />
          </div>
        )}
      </Panel>
    ),
  });

  const related = [...relatedConditions.filter((r) => r.href), ...relatedSymptoms.map((s) => ({ name: s.name, href: `/symptoms/${s.slug}` }))].slice(0, 6);
  const hasRefs = clinical.some((s) => s.id === "cd-references");

  return (
    <div className="bg-canvas">
      <TitleBlock name={name} short={short} definition={definition} trail={[{ label: "Understand", href: "/conditions" }, ...(category ? [{ label: category.title, href: category.href }] : [])]} subject={subject} review={review} crisis={crisis} />

      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <ReferenceTabs tabs={tabs} label={`${called}, in ${NUMBER_WORDS[tabs.length] ?? tabs.length} parts`} />
      </div>

      <div className="mx-auto mt-24 max-w-[1320px] px-5 sm:mt-28 sm:px-8">
        <ClinicalDetail id="clinical-detail" sections={clinical} name={name} />
      </div>

      <footer className="mx-auto mt-16 max-w-[1320px] px-5 pb-16 sm:px-8">
        <div className="flex flex-col gap-6 border-t border-separator pt-8">
          {related.length > 0 && (
            <nav aria-labelledby="related-title" className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
              <h2 id="related-title" className="hp-heading text-label-primary">
                Related topics
              </h2>
              <ul className="flex flex-wrap gap-2">
                {related.map((r) => (
                  <li key={r.href}>
                    <Link href={r.href!} className="inline-flex min-h-10 items-center rounded-full px-4 text-[14.5px] font-medium text-label-primary ring-1 ring-black/[0.05] transition-colors hover:text-evergreen-800" style={{ background: tint }}>
                      {r.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-label-tertiary">
            <span>Educational information, not a diagnosis.</span>
            {hasRefs && (
              <>
                <span aria-hidden>|</span>
                <a href="#cd-references" className="font-medium text-evergreen-800 underline decoration-evergreen-200 underline-offset-4">
                  Sources
                </a>
              </>
            )}
          </p>
        </div>
      </footer>
    </div>
  );
}
