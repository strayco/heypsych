/**
 * A record section, rendered on the server for the clinical detail: prose as
 * paragraphs (with the record's links), lists as lists, label tables as
 * definition lists, interactions and side effects as rows. Keys become
 * words ("mdd_initial" → "MDD: starting dose"); nothing is cut short.
 */

import { Fragment } from "react";
import { RecordText } from "./parts";

type Rec = Record<string, unknown>;

const SKIP = new Set(["type", "heading", "id", "ux_display", "collapsible", "title"]);
/** Fields that are the section's prose, shown without a label. */
const PROSE = new Set(["text", "summary", "intro", "content", "highlight", "description", "simple_explanation", "overview", "note", "notes"]);
/** List fields shown without a label. */
const BARE_LIST = new Set(["items", "key_points", "list", "points"]);

const LABELS: Record<string, string> = {
  off_label: "Off-label",
  common: "Common",
  uncommon: "Less common",
  rare: "Rare",
  serious: "Serious",
  absolute: "Absolute",
  relative: "Relative",
  ideal_candidates: "Who it suits",
  screening_required: "Screening before starting",
  practitioner: "Practitioners",
  practitioners: "Practitioners",
  facility: "Settings",
  studies: "Studies",
  limitations: "Limitations",
  typical_session_cost: "Typical cost per session",
  total_treatment_cost: "Typical total cost",
  insurance_coverage: "Insurance",
  cost_effectiveness: "Cost-effectiveness",
  concurrent_therapies: "Works alongside",
  lifestyle_recommendations: "Lifestyle",
  pre_session: "At the start",
  treatment_phase: "During",
  during_session: "During",
  post_session: "At the end",
  preparation: "Preparation",
  procedure: "Steps",
  frequency: "Frequency",
  duration: "Duration",
  total_treatment_time: "Total time",
  immediate: "Early on",
  short_term: "Short term",
  long_term: "Long term",
  black_box: "Boxed warning",
  other: "Other warnings",
  patient_counseling: "What to tell patients",
  plain_language_list: "In plain words",
  pregnancy: "Pregnancy",
  lactation: "Breastfeeding",
  pediatrics: "Children and teens",
  pediatric: "Children and teens",
  children: "Children",
  geriatrics: "Older adults",
  geriatric: "Older adults",
  "older-adults": "Older adults",
  renal: "Kidney problems",
  renal_impairment: "Kidney problems",
  hepatic: "Liver problems",
  hepatic_impairment: "Liver problems",
  adult: "Adults",
  adults: "Adults",
  metric: "Measure",
  value: "Result",
  clinical_details: "Details",
  absorption: "Absorption",
  bioavailability: "Bioavailability",
  peak_plasma: "Peak level",
  half_life: "Half-life",
  metabolism: "Metabolism",
  excretion: "Excretion",
  protein_binding: "Protein binding",
  food_effect: "With food",
};

const ACRONYM = /^(mdd|ocd|ptsd|pmdd|gad|adhd|bdd|sad|bpd|iv|im|po|er|xr|ir|sr|cr|odt|mg|ect|tms|cbt|dbt|qt|ecg|ekg|cyp|bmi|gi|cns|maoi|ssri|snri|tca)$/i;
const DOSE_WORDS: Record<string, string> = { initial: "starting dose", start: "starting dose", titration: "adjusting the dose", max: "maximum", maximum: "maximum", maintenance: "maintenance", target: "target dose", typical: "typical dose", usual: "usual dose", range: "range" };

/** "mdd_initial" → "MDD: starting dose"; "social_anxiety_max" → "Social anxiety: maximum"; "half_life" → "Half-life". */
export function keyLabel(key: string): string {
  if (LABELS[key]) return LABELS[key];
  const tokens = key.split(/[_\s]+|-(?=[a-z])/).filter(Boolean);
  const word = (t: string) => (ACRONYM.test(t) ? t.toUpperCase() : t.toLowerCase());
  const last = tokens[tokens.length - 1]?.toLowerCase();
  if (tokens.length > 1 && last && DOSE_WORDS[last]) {
    const head = tokens.slice(0, -1).map(word).join(" ");
    return `${head.charAt(0).toUpperCase()}${head.slice(1)}: ${DOSE_WORDS[last]}`;
  }
  const s = tokens.map(word).join(" ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const isRec = (v: unknown): v is Rec => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const placeholder = (s: string) => /^(not applicable|n\/a|none|unknown|not specified|not established|tbd)\b/i.test(s.trim());

function Prose({ text }: { text: string }) {
  const paras = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  return (
    <>
      {paras.map((p) => (
        <p key={p} className="text-[16.5px] leading-relaxed text-label-primary">
          <RecordText text={p} />
        </p>
      ))}
    </>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item, i) => (
        <li key={`${i}-${item.slice(0, 24)}`} className="flex gap-3 text-[16px] leading-relaxed text-label-primary">
          <span aria-hidden className="mt-[0.62em] h-1.5 w-1.5 shrink-0 rounded-full bg-label-quaternary" />
          <span>
            <RecordText text={item} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Value({ value }: { value: unknown }) {
  if (typeof value === "string") return <RecordText text={value} />;
  if (typeof value === "number") return <>{value}</>;
  if (typeof value === "boolean") return <>{value ? "Yes" : "No"}</>;
  if (Array.isArray(value) && value.every((v) => typeof v === "string")) return <>{(value as string[]).join("; ")}</>;
  if (isRec(value)) return <Pairs data={value} />;
  return null;
}

function Pairs({ data }: { data: Rec }) {
  const rows = Object.entries(data).filter(([k, v]) => !SKIP.has(k) && v !== null && v !== undefined && v !== "" && !(typeof v === "string" && placeholder(v)));
  if (rows.length === 0) return null;
  return (
    <dl className="divide-y divide-[var(--color-separator)] border-y border-separator">
      {rows.map(([k, v]) => (
        <div key={k} className="grid gap-1 py-2.5 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] sm:gap-5">
          <dt className="text-[14.5px] font-semibold text-label-secondary">{keyLabel(k)}</dt>
          <dd className="text-[15.5px] leading-relaxed text-label-primary">
            <Value value={v} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Interactions, side effects, questions and links have a shape of their own. */
function Rows({ items }: { items: Rec[] }) {
  const str = (v: unknown) => (typeof v === "string" && v.trim() && !placeholder(v) ? v.trim() : null);
  return (
    <ul className="divide-y divide-[var(--color-separator)] border-y border-separator">
      {items.map((o, i) => {
        const name = str(o.with) ?? str(o.interactant) ?? str(o.symptom) ?? str(o.effect) ?? str(o.risk) ?? str(o.contraindication) ?? str(o.parameter) ?? str(o.condition_name) ?? str(o.q) ?? str(o.question) ?? str(o.label) ?? str(o.title) ?? str(o.name);
        const rest = Object.entries(o).filter(([k, v]) => !["with", "interactant", "symptom", "effect", "risk", "contraindication", "parameter", "condition_name", "q", "question", "label", "title", "name", "url", "condition_slug", "relationship"].includes(k) && v !== null && v !== undefined && v !== "" && !(typeof v === "string" && placeholder(v)));
        const url = str(o.url);
        return (
          <li key={i} className="py-3">
            {name && (
              <p className="text-[16px] font-semibold leading-snug text-label-primary">
                {url && /^https?:\/\//.test(url) ? (
                  <a href={url} rel="noopener noreferrer" target="_blank" className="hp-link">
                    {name}
                  </a>
                ) : (
                  <RecordText text={name} />
                )}
              </p>
            )}
            {rest.length > 0 && (
              <div className="mt-1 space-y-1">
                {rest.map(([k, v]) => (
                  <p key={k} className="text-[15px] leading-relaxed text-label-secondary">
                    {!["mechanism", "a", "answer", "action", "risk", "patient_note", "notes", "note", "context", "description"].includes(k) && <span className="font-medium text-label-primary">{keyLabel(k)}: </span>}
                    <Value value={v} />
                  </p>
                ))}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** One record section, field by field, in the record's order. */
export function SectionBody({ data, skip = [] }: { data: Rec; skip?: string[] }) {
  const entries = Object.entries(data).filter(([k, v]) => !SKIP.has(k) && !skip.includes(k) && v !== null && v !== undefined && v !== "");
  return (
    <div className="space-y-5">
      {entries.map(([k, v]) => {
        if (typeof v === "string") {
          if (placeholder(v)) return null;
          if (PROSE.has(k)) return <Prose key={k} text={v} />;
          return (
            <p key={k} className="text-[16px] leading-relaxed text-label-primary">
              <span className="font-semibold">{keyLabel(k)}: </span>
              <RecordText text={v} />
            </p>
          );
        }
        if (Array.isArray(v)) {
          const strings = v.filter((x): x is string => typeof x === "string" && x.trim().length > 0 && !placeholder(x));
          const objects = v.filter(isRec);
          if (strings.length === 0 && objects.length === 0) return null;
          return (
            <div key={k}>
              {!BARE_LIST.has(k) && <h4 className="mb-2 text-[15px] font-semibold text-label-secondary">{keyLabel(k)}</h4>}
              {strings.length > 0 && <List items={strings} />}
              {objects.length > 0 && <Rows items={objects} />}
            </div>
          );
        }
        if (isRec(v)) {
          // A citation reads as one line.
          if (k === "citation") {
            const bits = ["authors", "title", "journal", "year"].map((f) => v[f]).filter((x) => (typeof x === "string" && !placeholder(x)) || typeof x === "number");
            return bits.length ? (
              <p key={k} className="text-[14.5px] leading-relaxed text-label-secondary">
                <span className="font-semibold text-label-primary">Source: </span>
                {bits.join(". ")}
              </p>
            ) : null;
          }
          return (
            <div key={k}>
              <h4 className="mb-2 text-[15px] font-semibold text-label-secondary">{keyLabel(k)}</h4>
              <Pairs data={v} />
            </div>
          );
        }
        if (typeof v === "number" || typeof v === "boolean") {
          return (
            <p key={k} className="text-[16px] text-label-primary">
              <span className="font-semibold">{keyLabel(k)}: </span>
              {typeof v === "boolean" ? (v ? "Yes" : "No") : v}
            </p>
          );
        }
        return <Fragment key={k} />;
      })}
    </div>
  );
}

export { Pairs, Rows, List as RecordList };
