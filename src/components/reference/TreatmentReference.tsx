/**
 * A treatment, as a reference people can take in quickly and go deeper in.
 *
 * The title block says what it is called, what kind of treatment it is and
 * what it is, with the few facts a reader scans in seconds and anything that
 * must be known first. Then the pathways that fit its kind, one open at a
 * time:
 *
 * - medicines and supplements: what it's for, how it works, what to expect,
 *   side effects and risks, how it compares, questions to ask;
 * - therapies and complementary approaches: what happens, what it's for,
 *   what it asks of you, what can be hard, who provides it, evidence and
 *   limits, related approaches;
 * - procedures and treatments in research: what happens, what it's for,
 *   side effects and risks, who provides it, evidence and limits, how it
 *   compares.
 *
 * Every pathway is built from the record by `src/domains/visual/`
 * adapters; one the record cannot fill is left out. The clinical detail
 * follows for the reader who wants the record in full.
 */

import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import type { Matrix } from "@/domains/visual/schema";
import { buildTreatmentExperience } from "@/domains/treatments/experience/model";
import {
  brandLine,
  classLine,
  courseOf,
  definitionOf,
  displayTitle,
  evidenceOf,
  groupedUses,
  howTaken,
  isDrugLike,
  outcomesOf,
  participationOf,
  plain,
  providersOf,
  researchStatus,
  risksOf,
  sentences,
  sourcesOf,
  stoppingOf,
  boxedPlainOf,
  interactionsSituation,
  takingOf,
  timelineOf,
  timeToWork,
  timingNotesOf,
  treatmentKind,
} from "@/domains/visual/treatment-visuals";
import { curatedComparisonsFor, familyOf, relatedApproaches } from "@/domains/visual/treatment-relations";
import { treatmentFacts } from "@/domains/path/facts";
import { treatmentQuestions } from "@/domains/path/questions";
import { featureFlags } from "@/lib/config/feature-flags";
import { SaveToPath } from "@/components/path/SaveToPath";
import { Pathways, type PathwayTab } from "./treatment/Pathways";
import { TitleBlock, UsesFact, type Fact } from "./treatment/TitleBlock";
import { ClinicalDetail } from "./treatment/ClinicalDetail";
import {
  AsksPanel,
  ComparePanel,
  EvidencePanel,
  ExpectPanel,
  HardPanel,
  HowItWorksPanel,
  ProvidersPanel,
  QuestionsPanel,
  RisksPanel,
  SessionsPanel,
  UsesPanel,
  clinicianFor,
} from "./treatment/panels";

type Rec = Record<string, unknown>;

const section = (t: TreatmentV3, type: string) => (t.sections ?? []).find((s) => s.type === type) as Rec | undefined;
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);

export async function TreatmentReference({
  treatment,
  comparison = null,
  comparedFor = null,
}: {
  treatment: TreatmentV3;
  /** Built on the server: this treatment beside the usual first choices for its main use. */
  comparison?: Matrix | null;
  comparedFor?: string | null;
}) {
  const t = treatment;
  const x = buildTreatmentExperience(t);
  const kind = treatmentKind(t);
  const slug = t.identity.slug;
  const title = displayTitle(t);
  const aka = [brandLine(t), classLine(t)].filter(Boolean).join(" · ") || null;
  const groups = groupedUses(x, kind);
  const drug = isDrugLike(kind);
  const medicine = kind === "medication" || kind === "supplement";
  const course = courseOf(t);
  const risks = risksOf(t, x);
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
  const mainUse = [...groups.main, ...groups.other].find((u) => u.hasPage) ?? null;

  // The facts a reader scans in seconds.
  const scan: Fact[] = [];
  const listed = [...groups.main, ...groups.other];
  const usesTotal = listed.length + groups.extra.length;
  if (usesTotal > 0) {
    scan.push({
      id: "uses",
      label: kind === "therapy" || kind === "complementary" ? "Commonly used for" : listed.length ? "Used for" : "Used off-label for",
      value: <UsesFact uses={listed.length ? listed : groups.extra} approved={drug && groups.approved} total={usesTotal} />,
    });
  }
  if (medicine) {
    const taken = howTaken(t);
    if (taken) scan.push({ id: "taken", label: "How it’s taken", value: taken });
    const when = timeToWork(t);
    if (when) scan.push({ id: "when", label: "Time to work", value: when });
  } else if (course) {
    if (course.length) scan.push({ id: "course", label: "A typical course", value: course.length });
    const sessions = [course.sessionLength, course.frequency ? course.frequency.charAt(0).toLowerCase() + course.frequency.slice(1) : null].filter(Boolean).join(", ");
    if (sessions) scan.push({ id: "sessions", label: "Sessions", value: sessions.charAt(0).toUpperCase() + sessions.slice(1) });
  }

  // Where "compare" starts: this treatment beside the first other usual choice, or another of its family.
  const family = await familyOf(t);
  const other = comparison?.rows.find((r) => !r.current)?.id ?? family?.members[0]?.slug ?? null;
  const compareHref = other ? `/treatments/compare?items=${slug},${other}` : `/treatments/compare?items=${slug}`;

  const mechanism = sentences(text(section(t, "mechanism")?.text), 2);
  const tabs: PathwayTab[] = [];
  const add = (id: string, label: string, icon: PathwayTab["icon"], panel: React.ReactNode) => {
    if (panel) tabs.push({ id, label, icon, panel });
  };

  const usesPanel = UsesPanel({ groups, kind, name: title, outcomes: medicine ? [] : outcomesOf(t) });
  const risksPanel = RisksPanel({
    kind,
    name: title,
    risks,
    boxed: x.boxedWarning ? plain(x.boxedWarning) : null,
    situations,
    summary: sentences(text(section(t, "adverse_effects")?.summary), 2),
  });

  if (medicine) {
    const details = ((t.clinical_profile?.modality_details as Rec | undefined)?.details ?? {}) as Rec;
    const supplementFacts = kind === "supplement" ? [{ label: "What it is", value: text(details.compound_type) }, { label: "Where it comes from", value: text(details.natural_source) }].filter((f): f is { label: string; value: string } => Boolean(f.value)) : [];
    add("uses", "What it’s for", "uses", usesPanel);
    add("how-it-works", "How it works", "how", HowItWorksPanel({ name: title, mechanism, placeInCare: sentences(text(section(t, "clinical_context")?.text), 3), family, facts: supplementFacts, compareHref: other ? compareHref : null }));
    add("expect", "What to expect", "expect", ExpectPanel({ name: title, timeline: timelineOf(t, x), notes: timingNotesOf(t), taking: takingOf(t), stopping: stoppingOf(t) }));
    add("risks", "Side effects & risks", "risks", risksPanel);
    add("compare", "How it compares", "compare", ComparePanel({ name: title, matrix: comparison, comparedFor, compareHref, curated }));
    add(
      "questions",
      "Questions to ask",
      "questions",
      QuestionsPanel({ kind, questions, save: featureFlags.pathWorkspace ? <SaveToPath kind="treatment" slug={slug} name={x.name} facts={facts} /> : null })
    );
  } else {
    const participation = participationOf(t);
    const providers = providersOf(t);
    const research = kind === "procedure" || kind === "investigational";
    const related = mainUse && !research ? await relatedApproaches(t, mainUse.slug) : [];
    const alongside = ((section(t, "integration_support")?.concurrent_therapies ?? []) as unknown[]).filter((v): v is string => typeof v === "string" && v.trim().length > 0);
    add("sessions", "What happens", "sessions", SessionsPanel({ name: title, kind, mechanism, course }));
    add("uses", "What it’s for", "uses", usesPanel);
    if (research) {
      add("risks", "Side effects & risks", "risks", risksPanel);
    } else {
      add("asks", "What it asks of you", "asks", AsksPanel({ course, participation }));
      add("hard", "What can be hard", "hard", HardPanel({ overall: sentences(text((t.clinical_profile?.safety as Rec | undefined)?.overall_safety), 1), risks }));
    }
    add("providers", "Who provides it", "providers", ProvidersPanel({ kind, providers, screening: participation?.screening ?? [], questions }));
    add("evidence", "Evidence and limits", "evidence", EvidencePanel({ evidence, sourceCount: sources.length }));
    add(research ? "compare" : "related", research ? "How it compares" : "Related approaches", research ? "compare" : "related", ComparePanel({ name: title, matrix: comparison, comparedFor: comparedFor ?? mainUse?.name ?? null, compareHref, curated, related, alongside }));
  }

  return (
    <div className="bg-canvas" itemScope itemType="https://schema.org/MedicalWebPage">
      <TitleBlock treatment={t} kind={kind} title={title} aka={aka} definition={definitionOf(t)} facts={scan} boxed={boxedPlain} status={researchStatus(t)} />

      {/* One pathway needs no tabs: it is simply the page's next section. */}
      {tabs.length > 1 && (
        <div className="mx-auto max-w-[1320px] px-5 pb-6 sm:px-8">
          <Pathways tabs={tabs} label={`${title}: pathways`} />
        </div>
      )}
      {tabs.length === 1 && (
        <section id={tabs[0].id} className="mx-auto max-w-[1320px] scroll-mt-24 border-t border-separator px-5 pb-6 pt-10 sm:px-8">
          {tabs[0].panel}
        </section>
      )}

      <p className="mx-auto max-w-[1320px] px-5 pb-12 pt-8 text-[14px] text-label-tertiary sm:px-8">
        Educational information, not a diagnosis or medical advice. Decisions about {kind === "therapy" || kind === "complementary" ? "treatment" : /^[A-Z][a-z]/.test(title) ? title.charAt(0).toLowerCase() + title.slice(1) : title} are made with {clinicianFor(kind)}.
      </p>

      <ClinicalDetail treatment={t} kind={kind} title={title} />
    </div>
  );
}
