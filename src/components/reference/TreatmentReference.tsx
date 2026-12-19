/**
 * A treatment, as a reference people can take in quickly and go deeper in.
 *
 * The opening says what it is called and what kind of treatment it is, one
 * lede that adds to the title, and beside it what deserves attention first:
 * a medicine's boxed warnings and serious risks, or what a course of a
 * therapy or procedure is like. Then the guide: the pathways that fit its
 * kind, each answered in a few words, opened one at a time —
 *
 * - medicines and supplements: what it's for, when it works, side effects,
 *   risks, how it's taken, how it compares, questions to ask;
 * - therapies and complementary approaches: what happens, what it's for,
 *   what it asks of you, what can be hard, who provides it, evidence and
 *   limits, related approaches;
 * - procedures and treatments in research: what happens, what it's for,
 *   side effects and risks, who provides it, evidence and limits, how it
 *   compares.
 *
 * Every pathway is built from the record by `src/domains/visual/` adapters;
 * one the record cannot fill is left out. The clinical reference follows for
 * the reader who wants the record in full, then the natural next steps.
 */

import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import type { Matrix } from "@/domains/visual/schema";
import { buildTreatmentExperience, type ConditionUse } from "@/domains/treatments/experience/model";
import {
  boxedPlainOf,
  conditionLabel,
  courseOf,
  displayTitle,
  evidenceOf,
  groupedUses,
  howTaken,
  interactionsSituation,
  isDrugLike,
  outcomesOf,
  participationOf,
  providersOf,
  researchStatus,
  risksOf,
  sentences,
  sourcesOf,
  stoppingOf,
  takingOf,
  timelineOf,
  timeToWork,
  timingNotesOf,
  treatmentKind,
  type TreatmentKind,
  type UseGroups,
} from "@/domains/visual/treatment-visuals";
import {
  compareAnswer,
  contextLine,
  courseFigure,
  effectsAnswer,
  evidenceAnswer,
  firstOf,
  happensAnswer,
  joinWords,
  ledeOf,
  listAnswer,
  nameInSentence,
  risksAnswer,
  safetyOf,
  labelOfUse,
  usesAnswer,
} from "@/domains/visual/treatment-guide";
import { curatedComparisonsFor, familyOf, relatedApproaches } from "@/domains/visual/treatment-relations";
import { firstChoiceRule } from "@/domains/treatments/first-choices";
import { treatmentFacts } from "@/domains/path/facts";
import { treatmentQuestions } from "@/domains/path/questions";
import { featureFlags } from "@/lib/config/feature-flags";
import { SaveToPath } from "@/components/path/SaveToPath";
import { Guide, type GuideItem } from "./treatment/Guide";
import { TitleBlock } from "./treatment/TitleBlock";
import { SafetyCard } from "./treatment/SafetyCard";
import { CourseCard } from "./treatment/CourseCard";
import { ClinicalDetail } from "./treatment/ClinicalDetail";
import { NextSteps, type NextStep } from "./treatment/NextSteps";
import type { IndicationTier, IndicationUse } from "./treatment/Indications";
import {
  AsksPanel,
  ComparePanel,
  EffectsPanel,
  EvidencePanel,
  ExpectPanel,
  HardPanel,
  ProvidersPanel,
  QuestionsPanel,
  RisksPanel,
  SessionsPanel,
  TakingPanel,
  UsesPanel,
  clinicianFor,
  type NextPathway,
} from "./treatment/panels";

type Rec = Record<string, unknown>;

const section = (t: TreatmentV3, type: string) => (t.sections ?? []).find((s) => s.type === type) as Rec | undefined;
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
const bare = (name: string) => name.replace(/\s*\([^()]*\)\s*$/, "");
const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/** The uses as tiers of the approval ladder: approved, listed without a flag, off-label (or common and less established, for kinds without approval). */
function tiersOf(groups: UseGroups, kind: TreatmentKind): IndicationTier[] {
  const item = (u: ConditionUse): IndicationUse => ({ key: `${u.slug}:${u.name}`, label: labelOfUse(u), slug: u.hasPage ? u.slug : null, context: u.context ? sentences(u.context, 2) : null });
  const tiers: IndicationTier[] = [];
  const drug = isDrugLike(kind);
  if (drug && groups.approved) {
    // Devices are mostly cleared (510(k)) rather than approved; a record's flag does not say which.
    const device = kind === "procedure";
    tiers.push({
      id: "approved",
      label: device ? "FDA-cleared or approved" : "FDA-approved",
      note: device ? "The FDA has cleared or approved a device for these uses." : "The FDA has approved it for these uses.",
      status: device ? "FDA-cleared or approved use" : "FDA-approved use",
      mark: "check",
      uses: groups.main.map(item),
    });
    if (groups.other.length) tiers.push({ id: "other", label: "Also used for", note: "Uses in its record without an approval flag; whether the FDA has approved them is not recorded.", status: "A use in its record; approval not recorded", mark: "dot", uses: groups.other.map(item) });
  } else if (groups.main.length) {
    const therapyLike = kind === "therapy" || kind === "complementary";
    tiers.push({
      id: "main",
      label: therapyLike ? "Commonly used for" : "Used for",
      note: drug ? "Whether the FDA has approved these uses is not in HeyPsych’s records." : null,
      status: therapyLike ? "A common use" : drug ? "A use in its record; approval not recorded" : "A use in its record",
      mark: "dot",
      uses: groups.main.map(item),
    });
  }
  if (groups.extra.length) {
    tiers.push(
      drug
        ? { id: "offlabel", label: "Off-label", note: "Prescribed for conditions it is not approved for; that is common and legal.", status: "Off-label use", mark: "ring", uses: groups.extra.map(item) }
        : { id: "extra", label: groups.main.length ? "Also used for" : "Used for", note: groups.main.length ? "Less established uses its record names." : null, status: groups.main.length ? "A less established use" : "A use in its record", mark: "ring", uses: groups.extra.map(item) }
    );
  }
  return tiers;
}

export async function TreatmentReference({
  treatment,
  comparison = null,
  comparedFor = null,
  comparedSlug = null,
}: {
  treatment: TreatmentV3;
  /** Built on the server: this treatment beside the usual first choices for its main use. */
  comparison?: Matrix | null;
  comparedFor?: string | null;
  /** The condition the comparison is for, whose guideline basis the comparison states. */
  comparedSlug?: string | null;
}) {
  const t = treatment;
  const x = buildTreatmentExperience(t);
  const kind = treatmentKind(t);
  const slug = t.identity.slug;
  const title = displayTitle(t);
  const groups = groupedUses(x, kind);
  const medicine = kind === "medication" || kind === "supplement";
  const therapyLike = kind === "therapy" || kind === "complementary";
  const research = kind === "procedure" || kind === "investigational";
  const course = courseOf(t);
  const risks = risksOf(t, x);
  const safety = safetyOf(t, x);
  const evidence = evidenceOf(t);
  const sources = sourcesOf(t);
  const facts = treatmentFacts(t);
  // The shared plain boxed warning can be clipped; questions quote the whole sentence.
  const boxedPlain = boxedPlainOf(x);
  const questions = treatmentQuestions(x.name, facts).map((q) => (q.basis && q.basis === facts.boxedWarning ? { ...q, basis: boxedPlain } : q));
  // Situations as the record states them; "On other medicines" rebuilt so no interaction is cut short.
  const interactions = interactionsSituation(t);
  const situations = [...x.situations.filter((s) => s.id !== "interactions"), ...(interactions ? [interactions] : [])];
  const curated = curatedComparisonsFor(slug).map((c) => ({ slug: c.slug, name: c.name }));
  const listed = [...groups.main, ...groups.other];
  const mainUse = [...listed, ...groups.extra].find((u) => u.hasPage) ?? null;
  const tiers = tiersOf(groups, kind);
  const rule = comparison && comparedSlug ? firstChoiceRule(comparedSlug) : null;
  const basis = rule ? { text: rule.basis, sources: rule.sources } : null;

  // Where "compare" starts: this treatment beside the first other usual choice, or another of its family.
  const family = await familyOf(t);
  const otherRow = comparison?.rows.find((r) => !r.current) ?? null;
  const other = otherRow ? { slug: otherRow.id, name: otherRow.label } : family?.members[0] ? { slug: family.members[0].slug, name: bare(family.members[0].name) } : null;
  const compareHref = other ? `/treatments/compare?items=${slug},${other.slug}` : `/treatments/compare?items=${slug}`;
  const compared = comparison?.rows.filter((r) => !r.current).map((r) => r.label) ?? [];

  const mechanism = sentences(text(section(t, "mechanism")?.text), 2);
  // Each pathway is built from its record; one with nothing to show is left out, and each panel's last
  // link names the pathway that actually follows it.
  type Spec = Omit<GuideItem, "panel"> & { build: (next: NextPathway) => React.ReactNode };
  const specs: Spec[] = [];
  const add = (spec: Spec) => specs.push(spec);

  if (medicine) {
    const notes = timingNotesOf(t);
    const taken = howTaken(t);
    const chapterIds = new Set((t.sections ?? []).map((s) => String(s.type)));
    const timeline = timelineOf(t, x);
    add({ id: "uses", label: "What it’s for", icon: "uses", answer: usesAnswer(groups, kind), build: (next) => UsesPanel({ tiers, kind, approved: groups.approved ? groups.main.length : 0, offLabel: groups.extra.length, next }) });
    add({ id: "expect", label: "When it works", icon: "expect", answer: timeToWork(t) ?? (notes[0] && notes[0].text.length <= 110 ? notes[0].text : null), build: (next) => ExpectPanel({ name: title, timeline, notes, when: timeToWork(t), next }) });
    add({ id: "side-effects", label: "Side effects", icon: "effects", answer: effectsAnswer(x.sideEffects), build: (next) => EffectsPanel({ name: title, effects: x.sideEffects, summary: sentences(text(section(t, "adverse_effects")?.summary), 2), next }) });
    add({ id: "risks", label: "Risks", icon: "risks", answer: risksAnswer(safety, risks.doNotCombine), tone: safety.boxed.length ? "caution" : null, build: (next) => RisksPanel({ kind, safety, risks, situations, summary: null, next }) });
    add({
      id: "taking",
      label: "How it’s taken",
      icon: "taking",
      answer: taken,
      build: (next) =>
        TakingPanel({
          taken,
          taking: takingOf(t),
          stopping: stoppingOf(t),
          chapters: [chapterIds.has("dosing") ? { id: "dosing", title: "Dosing, as labelled" } : null, chapterIds.has("dosage_forms") ? { id: "dosage-forms", title: "Forms and strengths" } : null].filter((c): c is { id: string; title: string } => c !== null),
          next,
        }),
    });
    add({
      id: "compare",
      label: "How it compares",
      icon: "compare",
      answer: compareAnswer(compared, family?.members.length ?? null),
      build: (next) => ComparePanel({ title: "How it works and compares", name: title, mechanism, family, matrix: comparison, comparedFor, basis, compareHref, curated, next }),
    });
    add({
      id: "questions",
      label: "Questions to ask",
      icon: "questions",
      answer: questions.length ? `${questions.length} for ${clinicianFor(kind)}, each from this guide` : null,
      build: () => QuestionsPanel({ kind, questions, save: featureFlags.pathWorkspace ? <SaveToPath kind="treatment" slug={slug} name={x.name} facts={facts} /> : null }),
    });
  } else {
    const participation = participationOf(t);
    const providers = providersOf(t);
    const related = mainUse && !research ? await relatedApproaches(t, mainUse.slug) : [];
    const alongside = ((section(t, "integration_support")?.concurrent_therapies ?? []) as unknown[]).filter((v): v is string => typeof v === "string" && v.trim().length > 0);
    const common = risks.tiers.find((tier) => tier.id === "common")?.items ?? risks.tiers[0]?.items ?? [];
    const hardAnswer = common.length ? (joinWords(common.slice(0, 3).map((c, i) => (i === 0 ? c : lower(c)))).length <= 90 ? joinWords(common.slice(0, 3).map((c, i) => (i === 0 ? c : lower(c)))) : firstOf(common)) : null;
    add({ id: "sessions", label: "What happens", icon: "sessions", answer: happensAnswer(mechanism, course), build: (next) => SessionsPanel({ name: title, kind, mechanism, course, next }) });
    add({
      id: "uses",
      label: "What it’s for",
      icon: "uses",
      answer: usesAnswer(groups, kind),
      build: (next) => UsesPanel({ tiers, kind, approved: groups.approved ? groups.main.length : 0, offLabel: groups.extra.length, outcomes: outcomesOf(t), next }),
    });
    if (research) {
      add({ id: "risks", label: "Side effects and risks", icon: "risks", answer: hardAnswer ?? risksAnswer(safety, risks.doNotCombine), build: (next) => RisksPanel({ kind, safety, risks, situations, summary: sentences(text((t.clinical_profile?.safety as Rec | undefined)?.overall_safety), 1), next }) });
    } else {
      add({ id: "asks", label: "What it asks of you", icon: "asks", answer: firstOf(participation?.between ?? []) ?? course?.total ?? (participation?.limitation ? firstOf([participation.limitation.split(/;\s*/)[0]]) : null), build: (next) => AsksPanel({ course, participation, next }) });
      add({ id: "hard", label: "What can be hard", icon: "hard", answer: hardAnswer, build: (next) => HardPanel({ overall: sentences(text((t.clinical_profile?.safety as Rec | undefined)?.overall_safety), 1), risks, next }) });
    }
    add({ id: "providers", label: "Who provides it", icon: "providers", answer: listAnswer(providers?.practitioners ?? []), build: (next) => ProvidersPanel({ kind, providers, screening: participation?.screening ?? [], questions, next }) });
    add({ id: "evidence", label: "Evidence and limits", icon: "evidence", answer: evidenceAnswer(evidence?.level ?? null), build: (next) => EvidencePanel({ evidence, sourceCount: sources.length, next }) });
    const relatedNames = related.map((r) => r.name);
    add({
      id: research ? "compare" : "related",
      label: research ? "How it compares" : "Related approaches",
      icon: research ? "compare" : "related",
      answer: research ? compareAnswer(compared, null) : relatedNames.length ? `${relatedNames.slice(0, 2).map((n, i) => (i === 0 ? n : nameInSentence(n))).join(", ")}${relatedNames.length > 2 ? ` and ${relatedNames.length - 2} more` : ""}` : alongside.length ? `Often combined with ${lower(alongside[0])}` : null,
      build: () => ComparePanel({ title: research ? "How it compares" : "Related approaches", name: title, matrix: comparison, comparedFor: comparedFor ?? mainUse?.name ?? null, basis, compareHref, curated, related, alongside }),
    });
  }

  const present = specs.filter((spec) => spec.build(null));
  const items: GuideItem[] = present.map(({ build, ...item }, i) => ({ ...item, panel: build(present[i + 1] ? { to: present[i + 1].id, label: present[i + 1].label } : null) }));

  // What deserves attention first, beside the title.
  const aside = medicine ? <SafetyCard safety={safety} riskCount={risks.serious.length} /> : course ? <CourseCard course={course} figure={courseFigure(course)} therapyLike={therapyLike} /> : null;

  // The natural next stages: compare it, the condition it is for, finding who provides it.
  const steps: NextStep[] = [];
  if (other) steps.push({ id: "compare", kicker: "Compare", title: `${title} and ${nameInSentence(other.name)}`, text: "What each is used for, how soon it tends to help, side effects and risks, side by side.", href: compareHref });
  if (mainUse) steps.push({ id: "condition", kicker: "The condition", title: bare(conditionLabel(mainUse.name)), text: "How it is treated, the options side by side, and how it is assessed.", href: `/conditions/${mainUse.slug}#treatment` });
  steps.push(
    kind === "medication"
      ? { id: "care", kicker: "Find care", title: "Find a prescriber", text: "Psychiatrists and other clinicians who prescribe, and what to ask at a first appointment.", href: "/psychiatrists" }
      : therapyLike
        ? { id: "care", kicker: "Find care", title: "Find a therapist", text: "Kinds of help, how to reach them, and lower-cost options.", href: "/find-support" }
        : { id: "care", kicker: "Find care", title: "Find care", text: "Kinds of help, who provides what, and how to reach them.", href: "/find-support" }
  );

  return (
    <div className="bg-canvas" itemScope itemType="https://schema.org/MedicalWebPage">
      {/* A procedure's or practice's evidence is the evidence pathway's answer; the opening keeps only what must be known first
          (a treatment still in research, a supplement's regulation). */}
      <TitleBlock treatment={t} kind={kind} title={title} context={contextLine(t)} lede={ledeOf(t, listed.length + groups.extra.length > 0, boxedPlain)} status={kind === "investigational" || kind === "supplement" ? researchStatus(t) : null} aside={aside} />

      {/* One pathway needs no guide: it is simply the page's next section. */}
      {items.length > 1 && (
        <div className="mx-auto max-w-[1320px] px-5 pb-4 sm:px-8">
          <Guide items={items} label={`${title}: guide`} aliases={{ "how-it-works": "compare", "side-effects-and-risks": medicine ? "side-effects" : "risks" }} />
        </div>
      )}
      {items.length === 1 && (
        <section id={items[0].id} className="mx-auto max-w-[1320px] scroll-mt-24 border-t border-separator px-5 pb-6 pt-10 sm:px-8">
          {items[0].panel}
        </section>
      )}

      <p className="mx-auto max-w-[1320px] px-5 pb-10 pt-8 text-[14px] text-label-tertiary sm:px-8">
        Educational information, not a diagnosis or medical advice. Decisions about {therapyLike ? "treatment" : /^[A-Z][a-z]/.test(title) ? title.charAt(0).toLowerCase() + title.slice(1) : title} are made with {clinicianFor(kind)}.
      </p>

      <ClinicalDetail treatment={t} kind={kind} title={title} />
      <NextSteps steps={steps} heading="Where to go next" />
    </div>
  );
}
