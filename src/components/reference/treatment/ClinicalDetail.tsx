/**
 * The professional depth of a treatment reference, after the guide:
 * pharmacology, label dosing, interactions, warnings, monitoring, special
 * populations, evidence and sources, each a chapter rendered on the server
 * from the record and opened from a compact index into a reading drawer
 * (`ClinicalReference`). Nothing here is new information; it is the record
 * in full, for the reader who wants it.
 */

import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import { readingMinutes } from "@/components/guide/guide-text";
import { ClinicalReference, type ReferenceChapter } from "./ClinicalReference";
import { sourcesOf, type TreatmentKind } from "@/domains/visual/treatment-visuals";
import { Pairs, SectionBody } from "./RecordContent";
import { RecordText } from "./parts";

type Rec = Record<string, unknown>;

interface ChapterSpec {
  type: string;
  title: string;
  group: string;
}

const MEDICINE: ChapterSpec[] = [
  { type: "mechanism", title: "Pharmacology", group: "Pharmacology and dosing" },
  { type: "dosing", title: "Dosing, as labelled", group: "Pharmacology and dosing" },
  { type: "dosage_forms", title: "Forms and strengths", group: "Pharmacology and dosing" },
  { type: "onset_duration", title: "Timing in detail", group: "Pharmacology and dosing" },
  { type: "tapering", title: "Stopping", group: "Pharmacology and dosing" },
  { type: "warnings", title: "Warnings and precautions", group: "Safety" },
  { type: "adverse_effects", title: "Side effects in detail", group: "Safety" },
  { type: "interactions", title: "Interactions", group: "Safety" },
  { type: "contraindications", title: "Contraindications", group: "Safety" },
  { type: "monitoring", title: "Monitoring", group: "Safety" },
  { type: "special_populations", title: "Pregnancy, age and other situations", group: "Safety" },
  { type: "efficacy", title: "Effectiveness", group: "Evidence" },
  { type: "clinical_context", title: "Where it fits in care", group: "Evidence" },
  { type: "indications", title: "Uses in detail", group: "Evidence" },
  { type: "clinical_notes", title: "Clinical notes", group: "Evidence" },
];

const COURSE: ChapterSpec[] = [
  { type: "mechanism", title: "How it works", group: "How it is done" },
  { type: "protocol", title: "Protocol", group: "How it is done" },
  { type: "session_structure", title: "Session structure", group: "How it is done" },
  { type: "treatment_variants", title: "Variants", group: "How it is done" },
  { type: "equipment", title: "Equipment", group: "How it is done" },
  { type: "patient_selection", title: "Who it suits", group: "Who it suits" },
  { type: "training_requirements", title: "Training and settings", group: "Who it suits" },
  { type: "contraindications", title: "Contraindications", group: "Who it suits" },
  { type: "special_populations", title: "Children, older adults and other situations", group: "Who it suits" },
  { type: "side_effects", title: "Side effects", group: "Who it suits" },
  { type: "research_evidence", title: "Research evidence", group: "Evidence" },
  { type: "expected_outcomes", title: "Expected outcomes", group: "Evidence" },
  { type: "integration_support", title: "Works alongside", group: "Evidence" },
  { type: "cost_considerations", title: "Cost", group: "Evidence" },
  { type: "clinical_notes", title: "Clinical notes", group: "Evidence" },
  { type: "indications", title: "Uses in detail", group: "Evidence" },
];

/** Sections the pathways already show in full, or that are not clinical detail. */
const LEFT_OUT = new Set(["references", "patient_experience", "faqs", "seo", "editorial"]);

function Pharmacology({ section, pk }: { section: Rec | undefined; pk: Rec | null }) {
  return (
    <div className="space-y-6">
      {section && <SectionBody data={section} />}
      {pk && (
        <div>
          <h4 className="mb-2 text-[15px] font-semibold text-label-secondary">Pharmacokinetics</h4>
          <Pairs data={pk} />
        </div>
      )}
    </div>
  );
}

export function ClinicalDetail({ treatment, kind, title }: { treatment: TreatmentV3; kind: TreatmentKind; title: string }) {
  const sections = (treatment.sections ?? []) as Rec[];
  const byType = new Map(sections.map((s) => [String(s.type), s]));
  const details = ((treatment.clinical_profile?.modality_details as Rec | undefined)?.details ?? {}) as Rec;
  const pk = details.pharmacokinetics && typeof details.pharmacokinetics === "object" ? (details.pharmacokinetics as Rec) : null;
  const specs = kind === "medication" || kind === "supplement" ? MEDICINE : COURSE;
  const chapters: ReferenceChapter[] = [];

  for (const spec of specs) {
    const section = byType.get(spec.type);
    if (spec.type === "mechanism" && (kind === "medication" || kind === "supplement")) {
      if (!section && !pk) continue;
      chapters.push({ id: "pharmacology", title: spec.title, group: spec.group, minutes: readingMinutes({ section, pk }), content: <Pharmacology section={section} pk={pk} /> });
      continue;
    }
    if (spec.type === "contraindications" && !section) {
      const list = (((treatment.clinical_profile?.safety as Rec | undefined)?.contraindications ?? []) as Rec[]).map((c) => String(c.contraindication ?? "")).filter(Boolean);
      if (list.length) chapters.push({ id: "contraindications", title: spec.title, group: spec.group, minutes: readingMinutes(list), content: <SectionBody data={{ items: list }} /> });
      continue;
    }
    if (!section) continue;
    chapters.push({ id: spec.type.replace(/_/g, "-"), title: spec.title, group: spec.group, minutes: readingMinutes(section), content: <SectionBody data={section} /> });
  }

  // Sections no list above names (older records' overview, a one-off section) still appear.
  const named = new Set(specs.map((s) => s.type));
  for (const s of sections) {
    const type = String(s.type);
    if (named.has(type) || LEFT_OUT.has(type)) continue;
    const heading = typeof s.heading === "string" && s.heading.trim() ? s.heading.trim() : type === "overview" ? "Overview" : type.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
    chapters.push({ id: type.replace(/_/g, "-"), title: heading, group: "More", minutes: readingMinutes(s), content: <SectionBody data={s} /> });
  }

  const faqs = (treatment.faqs ?? []).filter((f) => f.q && f.a);
  if (faqs.length) {
    chapters.push({
      id: "faqs",
      title: "Questions people ask",
      group: "Questions and sources",
      minutes: readingMinutes(faqs),
      content: (
        <div className="space-y-6">
          {faqs.map((f) => (
            <div key={f.q}>
              <h4 className="text-[16.5px] font-semibold text-label-primary">{f.q}</h4>
              <p className="mt-1.5 text-[16px] leading-relaxed text-label-secondary">
                <RecordText text={f.a} />
              </p>
            </div>
          ))}
        </div>
      ),
    });
  }

  const sources = sourcesOf(treatment);
  if (sources.length) {
    chapters.push({
      id: "sources",
      title: "Sources",
      group: "Questions and sources",
      minutes: 1,
      content: (
        <ol className="space-y-3.5">
          {sources.map((s, i) => (
            <li key={s.title} className="grid grid-cols-[1.75rem_minmax(0,1fr)] text-[15.5px] leading-relaxed">
              <span className="hp-figures text-label-tertiary">{i + 1}.</span>
              <span>
                {s.url ? (
                  <a href={s.url} rel="noopener noreferrer" target="_blank" className="hp-link font-medium">
                    {s.title}
                  </a>
                ) : (
                  <span className="font-medium text-label-primary">{s.title}</span>
                )}
                {s.detail && <span className="block text-[14px] text-label-secondary">{s.detail}</span>}
              </span>
            </li>
          ))}
        </ol>
      ),
    });
  }

  if (chapters.length === 0) return null;
  const groups = [...new Set([...specs.map((s) => s.group), "More", "Questions and sources"])];
  return (
    <section aria-labelledby="clinical-detail" id="full-guide" className="mx-auto max-w-[1320px] scroll-mt-24 px-5 pb-14 sm:px-8">
      <div className="border-t border-separator pt-10 sm:pt-12">
        <h2 id="clinical-detail" className="hp-heading">
          {chapters.length > 2 ? "Clinical reference" : `More about ${title}`}
        </h2>
        {chapters.length > 2 && (
          <p className="mt-2 max-w-[44rem] text-[16.5px] leading-relaxed text-label-secondary">
            {kind === "medication" || kind === "supplement" ? "Pharmacology, label dosing, interactions, monitoring, evidence and sources, as the record holds them." : "The protocol, who it suits, the research and sources, as the record holds them."}
          </p>
        )}
        <div className="mt-6">
          <ClinicalReference subject={title} groupOrder={groups} chapters={chapters} />
        </div>
      </div>
    </section>
  );
}
