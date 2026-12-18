/**
 * A condition, as a reference.
 *
 * The title block says what it is called and what it is, in plain words,
 * beside the subject's own picture. Five pathways follow as tabs, every panel
 * in the page: what it can look like, getting assessed, treatment, living
 * with it, finding care. Each panel has one heading, a short explanation, one
 * visual built from the record, one next step and links to its depth. The
 * questions people ask and the clinical detail (criteria, codes,
 * differential, course, references) follow on the same page, so a parent
 * finding their bearings and a psychiatrist checking criteria use the same
 * page, with no audience to choose. Everything shown comes from the record;
 * a part the record cannot fill is left out, never shown empty.
 */

import Link from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import type { ConditionExperience as Model } from "@/domains/conditions/experience/model";
import type { TreatmentForCondition } from "@/domains/treatments/experience/treatments-for-condition";
import type { RelatedLink } from "@/domains/conditions/experience/related";
import type { ConditionFacts } from "@/domains/path";
import type { NextStep as NavigationStep } from "@/domains/navigation/types";
import type { Matrix } from "@/domains/visual/schema";
import { frequencyFigures, type ClinicalSection, type EverydayTools, type Question, type ReviewLine, type Screener, type WhoAssesses } from "@/domains/visual/condition-reference";
import { assessmentSteps, lifeStages, signClusters } from "@/domains/visual/condition-visuals";
import { conditionSubject } from "@/lib/illustrations/subjects";
import { firstChoiceRule } from "@/domains/treatments/first-choices";
import { SaveToPath } from "@/components/path/SaveToPath";
import { NextStepsSection } from "@/components/navigation";
import { ClusterMap } from "@/components/visual/ClusterMap";
import { StageRail } from "@/components/visual/StageRail";
import { Pathway } from "@/components/visual/Pathway";
import { ComparisonMatrix } from "@/components/visual/ComparisonMatrix";
import { DotFigure } from "@/components/visual/DotFigure";
import { ReferenceTabs, type ReferenceTab } from "./ReferenceTabs";
import { TitleBlock } from "./condition/TitleBlock";
import { Depth, Panel, type Jump } from "./condition/Panel";
import { TreatmentKinds } from "./condition/TreatmentKinds";
import { EverydayToolsList } from "./condition/EverydayToolsList";
import { CommonQuestions } from "./condition/CommonQuestions";
import { ClinicalDetail } from "./condition/ClinicalDetail";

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
const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

/** "a, b and c". */
function series(items: string[]): string {
  return items.length <= 2 ? items.join(" and ") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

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

export function ConditionReference(props: Props) {
  const { slug, name, experience: x, content, treatments, category, family, review, who, screener, tools, questions, clinical, pathFacts, relatedSymptoms = [], relatedConditions = [], confusedWith = [], nextSteps = [] } = props;
  const short = x.shortName && x.shortName.length < name.length ? x.shortName : null;
  const called = short ?? "it";
  const subject = conditionSubject(slug, family);
  const firstChoices = firstChoiceRule(slug);
  const tint = subject.palette.tint;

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
  const plainFacts = [prevalence, onset].filter((t): t is string => !!t && t.length < 240);
  const reactions = [...strings(content.common_reactions_to_diagnosis), ...strings(description.common_reactions_to_diagnosis), ...strings((content.lived_experience as Record<string, unknown> | undefined)?.common_reactions_to_diagnosis)];
  const crisis = /suicid|self-harm|depress/i.test(name) || /suicid/i.test(overview ?? "");

  const tabs: ReferenceTab[] = [];
  const has = { assessment: steps.length > 0 || !!x.whenToSeekHelp || x.warningSigns.length > 0 || !!screener };

  // What it can look like -----------------------------------------------------
  if (x.symptoms.length || ages.length || overview) {
    const groups = x.symptoms.length;
    const jumps: Jump[] = ages.length ? [{ href: "#across-ages", label: "Across ages" }] : [];
    tabs.push({
      id: "look",
      label: "What it can look like",
      icon: "look",
      panel: (
        <Panel
          id="look-title"
          title="What it can look like"
          lede={
            <>
              <p>{groups >= 2 ? `Signs usually fall into ${NUMBER_WORDS[groups] ?? groups} groups, and everyone’s mix is different.` : overview ? overview : definition}</p>
              {plainFacts.length > 0 && <p className="mt-4">{plainFacts.join(" ")}</p>}
            </>
          }
          visual={
            clusters.length > 1 || listed.length > 0 ? (
              <Tinted color={tint}>
                <ClusterMap hub={short ?? "Signs"} clusters={clusters} rest={restOfSigns} label={`How the signs of ${short ?? name} group`} />
              </Tinted>
            ) : undefined
          }
          next={has.assessment ? { label: "How it’s assessed", href: "#assessment", inPage: true } : null}
          secondary={clinical.length ? { label: "Clinical detail", href: "#clinical-detail", inPage: true } : null}
          jumps={jumps}
          depth={
            ages.length > 0 ? (
              <Depth id="across-ages" title="Across ages">
                <StageRail stages={ages} label={`How ${short ?? name} can show at different ages`} />
              </Depth>
            ) : undefined
          }
        >
          {figures.length > 0 && (
            <div id="how-common" className="mt-6 space-y-3">
              {figures.map((f) => (
                <DotFigure key={f.caption} filled={f.filled} total={f.total} label={f.caption} caption={f.caption} />
              ))}
            </div>
          )}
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
      label: "Getting assessed",
      icon: "assessment",
      panel: (
        <Panel
          id="assessment-title"
          title="Getting assessed"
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
          next={screener ? { label: `Take the ${screener.name} screener`, href: screener.href } : { label: "Find someone who can assess this", href: "#care", inPage: true }}
          secondary={screener ? { label: "Find someone who can assess this", href: "#care", inPage: true } : null}
          jumps={jumps}
          after={
            <>
              {screener && (
                <p className="mt-3 max-w-[40rem] text-[14.5px] leading-relaxed text-label-secondary">
                  <span className="font-medium text-label-primary">{screener.fullName ?? screener.name}</span>
                  {screener.facts ? ` · ${screener.facts}` : ""}. A screener does not diagnose; it gives you something specific to bring to an appointment.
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
        />
      ),
    });
  }

  // Treatment -----------------------------------------------------------------
  if (treatments.length || x.approaches.length) {
    const approaches = x.approaches.map((a) => words(a.label));
    const jumps: Jump[] = [
      props.comparison ? { href: "#first-choices", label: "How the first choices compare" } : null,
      treatments.length ? { href: "#treatment-kinds", label: "Treatments by kind" } : null,
      clinical.some((s) => s.id === "cd-treatment") ? { href: "#cd-treatment", label: "Approaches in detail" } : null,
    ].filter((j): j is Jump => !!j);
    tabs.push({
      id: "treatment",
      label: "Treatment",
      icon: "treatment",
      panel: (
        <Panel
          id="treatment-title"
          title="Treatment"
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
                  <ComparisonMatrix caption={props.comparison.caption} columns={props.comparison.columns} rows={props.comparison.rows} note={props.comparison.note} />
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
              <Depth id="treatment-kinds" title="Treatments by kind">
                <TreatmentKinds treatments={treatments} />
              </Depth>
            ) : undefined
          }
        />
      ),
    });
  }

  // Living with it ------------------------------------------------------------
  if (x.selfHelp.length || x.impact.length || tools || reactions.length) {
    const areas = x.impact.map((i) => words(i.label));
    const jumps: Jump[] = [
      x.selfHelp.length ? { href: "#strategies", label: "Everyday strategies" } : null,
      tools ? { href: "#tools", label: "Apps and coaching" } : null,
      reactions.length ? { href: "#after-diagnosis", label: "After a diagnosis" } : null,
      { href: "#supporting", label: "Supporting someone" },
    ].filter((j): j is Jump => !!j);
    tabs.push({
      id: "living",
      label: short ? `Living with ${short}` : "Living with it",
      icon: "living",
      panel: (
        <Panel
          id="living-title"
          title={short ? `Living with ${short}` : "Living with it"}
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
                  <EverydayToolsList tools={tools} />
                </Depth>
              )}
              {reactions.length > 0 && (
                <Depth id="after-diagnosis" title="After a diagnosis">
                  <div className="max-w-[46rem]">
                    <Bullets items={reactions.slice(0, 8)} />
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
        />
      ),
    });
  }

  // Finding care --------------------------------------------------------------
  // The destination links never carry the condition: no health interest goes into a URL.
  tabs.push({
    id: "care",
    label: "Finding care",
    icon: "care",
    panel: (
      <Panel
        id="care-title"
        title="Finding care"
        lede={<p>{who?.text ?? "A good first step is your own doctor or a psychiatrist. Other kinds of help are here too, near you or online."}</p>}
        visual={
          <ul className="grid gap-3">
            <li>
              <Link href="/psychiatrists" className="group flex min-h-[5.5rem] items-center justify-between gap-4 rounded-[24px] bg-evergreen-800 px-6 py-5 text-white transition-colors hover:bg-evergreen-900">
                <span>
                  <span className="block text-[18px] font-semibold">Find a psychiatrist</span>
                  <span className="mt-1 block text-[15px] text-white/80">Psychiatrists who assess, diagnose and prescribe, by location.</span>
                </span>
                <ArrowRight aria-hidden className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
            <li>
              <Link href="/find-support" className="group flex min-h-[5.5rem] items-center justify-between gap-4 rounded-[24px] bg-surface px-6 py-5 ring-1 ring-separator transition-shadow hover:shadow-elevated">
                <span>
                  <span className="block text-[18px] font-semibold text-label-primary">Other kinds of help</span>
                  <span className="mt-1 block text-[15px] text-label-secondary">Therapists, online care, support lines, and how to choose between them.</span>
                </span>
                <ArrowRight aria-hidden className="h-5 w-5 shrink-0 text-evergreen-700 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
            <li>
              <a href="tel:988" className="group flex min-h-[5.5rem] items-center gap-4 rounded-[24px] bg-terracotta-50 px-6 py-5 ring-1 ring-terracotta-100">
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
        }
        depth={
          nextSteps.length > 0 ? (
            <NextStepsSection steps={nextSteps} heading="Next steps" audience="patient" maxSteps={6} sourceType="condition" sourceSlug={slug} />
          ) : undefined
        }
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
        <ReferenceTabs tabs={tabs} label={`${short ?? name}: pathways`} />
      </div>

      <div className="mx-auto mt-24 max-w-[1320px] space-y-24 px-5 sm:px-8">
        <CommonQuestions id="questions" questions={questions} subject={called === "it" ? name : called} />
        <ClinicalDetail id="clinical-detail" sections={clinical} name={name} />
      </div>

      <footer className="mx-auto mt-20 max-w-[1320px] px-5 pb-16 sm:px-8">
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
