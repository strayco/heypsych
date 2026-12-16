/**
 * A condition, as a visual reference.
 *
 * Opens with what the condition is called and what it is, in plain words;
 * then visual navigation through the dimensions the record actually holds
 * (what it can look like, getting assessed, treatment options, coping and
 * support, related conditions). Every panel is in the page; the full
 * clinical guide follows as the deeper layer, so the same page serves a
 * parent finding their bearings and a clinician checking criteria, with no
 * audience to choose and nothing written twice. Everything shown comes
 * from the record; nothing is scored, inferred or invented.
 */

import Link from "next/link";
import { ArrowRight, BookMarked, Check, LifeBuoy } from "lucide-react";
import type { ConditionExperience as Model, Group } from "@/domains/conditions/experience/model";
import { labelFor } from "@/domains/conditions/experience/model";
import type { TreatmentForCondition } from "@/domains/treatments/experience/treatments-for-condition";
import type { ConditionApps } from "@/lib/tools/apps-for-condition";
import { SaveToPath } from "@/components/path/SaveToPath";
import type { ConditionFacts } from "@/domains/path";
import { Waves, toneFor } from "@/components/illustrations/Waves";
import { Illustration } from "@/components/illustrations/Illustration";
import { ReferenceTabs, type ReferenceTab } from "./ReferenceTabs";

export interface RelatedLink {
  name: string;
  href?: string;
}

interface Props {
  slug: string;
  name: string;
  experience: Model;
  content: Record<string, unknown>;
  treatments: TreatmentForCondition[];
  apps?: ConditionApps | null;
  category?: { slug: string; title: string; href: string };
  pathFacts?: ConditionFacts | null;
  relatedSymptoms?: { slug: string; name: string }[];
  relatedConditions?: RelatedLink[];
  confusedWith?: RelatedLink[];
  lastReviewed?: string | null;
  sourceCount?: number;
  codes?: { icd10?: string; dsm5?: string };
}

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const list = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x : str((x as Record<string, unknown>)?.text) ?? str((x as Record<string, unknown>)?.name))).filter((x): x is string => !!x) : []);
const sentences = (s: string | null, n: number) => (s ? (s.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [s]).slice(0, n).join("").trim() : null);

function JumpLinks({ links }: { links: { href: string; label: string }[] }) {
  if (links.length < 2) return null;
  return (
    <p className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-2 text-[14.5px]">
      <span className="font-medium text-label-tertiary">Jump to</span>
      {links.map((l, i) => (
        <span key={l.href} className="flex items-baseline gap-3">
          {i > 0 && <span aria-hidden className="text-label-quaternary">·</span>}
          <a href={l.href} className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
            {l.label}
          </a>
        </span>
      ))}
    </p>
  );
}

function SubHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h3 id={id} className="hp-heading scroll-mt-32 text-[24px] sm:text-[28px]">
      {children}
    </h3>
  );
}

function GroupCards({ groups, max = 6 }: { groups: Group[]; max?: number }) {
  return (
    <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {groups.map((g) => (
        <div key={g.id} className="rounded-[22px] bg-white p-5 ring-1 ring-separator">
          <p className="text-[15.5px] font-semibold text-label-primary">{g.label}</p>
          <ul className="mt-3 space-y-2">
            {g.items.slice(0, max).map((item) => (
              <li key={item} className="flex gap-2.5 text-[14.5px] leading-snug text-label-secondary">
                <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-evergreen-500" />
                {item}
              </li>
            ))}
          </ul>
          {g.items.length > max && (
            <details className="mt-2">
              <summary className="cursor-pointer text-[13.5px] font-medium text-evergreen-700">{g.items.length - max} more</summary>
              <ul className="mt-2 space-y-2">
                {g.items.slice(max).map((item) => (
                  <li key={item} className="flex gap-2.5 text-[14.5px] leading-snug text-label-secondary">
                    <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-evergreen-500" />
                    {item}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      ))}
    </div>
  );
}

function Links({ items }: { items: RelatedLink[] }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {items.map((r) => (
        <li key={r.name}>
          {r.href ? (
            <Link href={r.href} className="inline-flex rounded-full bg-white px-3.5 py-1.5 text-[14px] font-medium text-label-primary ring-1 ring-separator hover:ring-evergreen-300">
              {r.name}
            </Link>
          ) : (
            <span className="inline-flex rounded-full bg-ivory px-3.5 py-1.5 text-[14px] text-label-secondary">{r.name}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Treatments are grouped by kind, never by a claimed tier: the records say which
 * conditions a treatment is used for and whether that use is FDA-approved, not
 * what is offered first. Within a kind, approved uses come first (the order the
 * domain gives).
 */
const KINDS: { id: string; label: string; note?: string; match: (m: string) => boolean }[] = [
  { id: "medication", label: "Medications", match: (m) => m === "medication" },
  { id: "therapy", label: "Therapies", match: (m) => m === "therapy" },
  { id: "interventional", label: "Brain stimulation and procedures", match: (m) => m === "interventional" },
  { id: "complementary", label: "Supplements and complementary approaches", note: "Not approved as treatments; each page says what the evidence shows.", match: (m) => m === "supplement" || m === "alternative" },
  { id: "research", label: "In research", note: "Studied in clinical trials; not approved for this condition.", match: (m) => m === "investigational" },
];

function TreatmentGroup({ label, note, items }: { label: string; note?: string; items: TreatmentForCondition[] }) {
  const shown = items.slice(0, 8);
  const rest = items.slice(8);
  const pill = (t: TreatmentForCondition) => (
    <li key={t.slug}>
      <Link href={`/treatments/${t.slug}`} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[14px] text-label-primary ring-1 ring-separator transition-colors hover:text-evergreen-800 hover:ring-evergreen-300">
        {t.name}
        {t.fdaApproved && (
          <>
            <Check aria-hidden className="h-3.5 w-3.5 text-evergreen-700" />
            <span className="sr-only">(FDA-approved for this condition)</span>
          </>
        )}
        {t.use === "off_label" && <span className="text-[12px] text-label-tertiary">off-label</span>}
      </Link>
    </li>
  );
  return (
    <div>
      <p className="flex items-baseline justify-between gap-3">
        <span className="text-[15px] font-semibold text-label-primary">{label}</span>
        <span className="text-[12.5px] tabular-nums text-label-tertiary">{items.length}</span>
      </p>
      {note && <p className="mt-0.5 text-[12.5px] leading-snug text-label-tertiary">{note}</p>}
      <ul className="mt-2.5 flex flex-wrap gap-2">{shown.map(pill)}</ul>
      {rest.length > 0 && (
        <details className="group mt-2">
          <summary className="cursor-pointer list-none text-[13.5px] font-medium text-evergreen-700 [&::-webkit-details-marker]:hidden">
            <span className="group-open:hidden">Show all {items.length}</span>
            <span className="hidden group-open:inline">Show fewer</span>
          </summary>
          <ul className="mt-2.5 flex flex-wrap gap-2">{rest.map(pill)}</ul>
        </details>
      )}
    </div>
  );
}

export function ConditionReference(props: Props) {
  const { slug, name, experience: x, content, treatments, category, pathFacts, relatedSymptoms = [], relatedConditions = [], confusedWith = [] } = props;
  const short = x.shortName && x.shortName.length < name.length ? x.shortName : null;
  const aeo = (content.aeo ?? {}) as Record<string, unknown>;
  const definition = str(aeo.what_is) ?? str(content.shortDefinition) ?? x.lede;
  const description = (content.description ?? {}) as Record<string, unknown>;
  const overview = typeof content.description === "string" ? content.description : str(description.overview);
  const stages = content.developmental_stages && typeof content.developmental_stages === "object" ? (Object.entries(content.developmental_stages as Record<string, unknown>).map(([k, v]) => ({ id: k, label: labelFor(k), items: list(v) })).filter((s) => s.items.length > 0)) : [];
  const evaluation = content.evaluation && typeof content.evaluation === "object" && !Array.isArray(content.evaluation) ? Object.entries(content.evaluation as Record<string, unknown>).map(([k, v]) => ({ id: k, label: labelFor(k), text: Array.isArray(v) ? list(v).join(", ") : str(v) })).filter((s): s is { id: string; label: string; text: string } => !!s.text) : [];
  const goals = list(content.treatment_goals);
  // Plain-language facts the record states for readers: how common, when it starts.
  const plainFacts = [str(content.prevalence), str(content.age_of_onset)].filter((t): t is string => !!t && t.length < 220).join(" ");
  const tone = toneFor(category?.slug);

  const tabs: ReferenceTab[] = [];

  if (x.symptoms.length || x.quotes.length || x.impact.length) {
    tabs.push({
      id: "look",
      label: "What it can look like",
      icon: "look",
      panel: (
        <div>
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
            <div className="relative overflow-hidden rounded-[28px] bg-ivory">
              <Illustration id="understand" className="h-full w-full object-cover" sizes="(min-width: 1024px) 560px, 100vw" />
              {x.frequencies[0] && (
                <div className="absolute bottom-4 left-4 right-4 rounded-[18px] bg-white/92 px-4 py-3 shadow-elevated backdrop-blur sm:right-auto">
                  <p className="text-[13px] text-label-secondary">How common</p>
                  <p className="mt-0.5 text-[15px] font-semibold text-label-primary">{x.frequencies.map((f) => `About ${f.display} ${f.group}`).join(" · ")}</p>
                </div>
              )}
            </div>
            <div>
              <h2 className="hp-title text-[34px] sm:text-[44px]">What it can look like</h2>
              <p className="mt-4 text-[17px] leading-relaxed text-label-primary">
                {x.symptoms.length > 0
                  ? `Signs usually fall into ${x.symptoms.length === 1 ? "one group" : `${x.symptoms.length} groups`}: ${x.symptoms.map((g) => g.label.toLowerCase()).join(", ")}. Everyone’s mix is different.`
                  : sentences(overview, 2) ?? definition}
                {plainFacts ? ` ${plainFacts}` : ""}
              </p>
              <p className="mt-3 text-[15px] leading-relaxed text-label-secondary">Only a clinician can make a diagnosis; this is to help you recognize what to ask about.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                {treatments.length > 0 && (
                  <a href="#treatment" className="inline-flex items-center gap-2 rounded-full bg-evergreen-800 px-5 py-3 text-[15px] font-semibold text-white hover:bg-evergreen-900">
                    Explore treatment options <ArrowRight aria-hidden className="h-4 w-4" />
                  </a>
                )}
                <a href="#full-guide" className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-[15px] font-semibold text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                  Clinical detail
                </a>
              </div>
              <JumpLinks
                links={[
                  x.symptoms.length ? { href: "#common-signs", label: "Common signs" } : null,
                  stages.length ? { href: "#across-ages", label: "Across ages" } : null,
                  x.impact.length ? { href: "#everyday-impact", label: "Everyday impact" } : null,
                ].filter((l): l is { href: string; label: string } => !!l)}
              />
            </div>
          </div>

          {x.symptoms.length > 0 && (
            <div className="mt-14">
              <SubHeading id="common-signs">Common signs</SubHeading>
              <GroupCards groups={x.symptoms} />
            </div>
          )}

          {stages.length > 0 && (
            <div className="mt-14">
              <SubHeading id="across-ages">Across ages</SubHeading>
              <ol className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                {stages.map((s, i) => (
                  <li key={s.id} className="relative rounded-[22px] bg-white p-5 ring-1 ring-separator">
                    <span className="hp-eyebrow">Stage {i + 1}</span>
                    <p className="mt-1.5 text-[16px] font-semibold text-label-primary">{s.label}</p>
                    <ul className="mt-2.5 space-y-2 text-[14px] leading-snug text-label-secondary">
                      {s.items.slice(0, 3).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {x.impact.length > 0 && (
            <div className="mt-14">
              <SubHeading id="everyday-impact">Everyday impact</SubHeading>
              <dl className="mt-5 grid gap-x-10 gap-y-5 md:grid-cols-2">
                {x.impact.map((im) => (
                  <div key={im.id} className="border-t border-separator pt-4">
                    <dt className="text-[15.5px] font-semibold text-label-primary">{im.label}</dt>
                    <dd className="mt-1 text-[14.5px] leading-relaxed text-label-secondary">{im.text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

        </div>
      ),
    });
  }

  if (evaluation.length || x.whenToSeekHelp || x.warningSigns.length) {
    tabs.push({
      id: "assessment",
      label: "Getting assessed",
      icon: "assessment",
      panel: (
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
          <div>
            <h2 className="hp-title text-[34px] sm:text-[44px]">Getting assessed</h2>
            {x.whenToSeekHelp && (
              <div className="mt-6 rounded-[24px] bg-evergreen-50 p-6">
                <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-evergreen-800">When to get checked</p>
                <p className="mt-2 text-[16.5px] leading-relaxed text-label-primary">{x.whenToSeekHelp}</p>
              </div>
            )}
            {x.warningSigns.length > 0 && (
              <div className="mt-5">
                <p className="text-[15px] font-semibold text-label-primary">Worth raising sooner</p>
                <ul className="mt-2 space-y-1.5 text-[14.5px] leading-snug text-label-secondary">
                  {x.warningSigns.map((w) => (
                    <li key={w} className="flex gap-2.5">
                      <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta-400" />
                      {w}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <Link href="/find-support" className="mt-6 inline-flex items-center gap-2 text-[15px] font-semibold text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
              Find someone who can assess this <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </div>
          <div>
            {evaluation.length > 0 && (
              <>
                <p className="hp-eyebrow">What an assessment usually involves</p>
                <ol className="mt-4 space-y-0">
                  {evaluation.map((s, i) => (
                    <li key={s.id} className="relative flex gap-4 pb-6 last:pb-0">
                      {i < evaluation.length - 1 && <span aria-hidden className="absolute left-[15px] top-9 h-[calc(100%-2.25rem)] w-px bg-separator-opaque" />}
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[14px] font-semibold text-evergreen-800 ring-1 ring-evergreen-200">{i + 1}</span>
                      <span>
                        <span className="block text-[15.5px] font-semibold text-label-primary">{s.label}</span>
                        <span className="mt-0.5 block text-[14.5px] leading-relaxed text-label-secondary">{s.text}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </>
            )}
            {confusedWith.length > 0 && (
              <div className="mt-8">
                <p className="text-[15px] font-semibold text-label-primary">Often confused with</p>
                <Links items={confusedWith} />
              </div>
            )}
            <p className="mt-8 text-[13.5px] text-label-tertiary">
              Diagnostic criteria and differential diagnosis are in the{" "}
              <a href="#full-guide" className="underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
                clinical detail
              </a>
              .
            </p>
          </div>
        </div>
      ),
    });
  }

  if (x.approaches.length || treatments.length) {
    // Within a kind, the usual first choices (the domain's ordering weight) lead, then approved uses, then the rest A–Z.
    const tier = (t: TreatmentForCondition) => (t.use === "primary" ? 0 : t.use === "secondary" ? 2 : 4) + (t.fdaApproved ? 0 : 1);
    const byKind = KINDS.map((k) => ({
      ...k,
      items: treatments.filter((t) => k.match(t.modality)).sort((a, b) => a.weight - b.weight || tier(a) - tier(b) || a.name.localeCompare(b.name)),
    })).filter((g) => g.items.length > 0);
    const anyApproved = treatments.some((t) => t.fdaApproved);
    tabs.push({
      id: "treatment",
      label: "Treatment options",
      icon: "treatment",
      panel: (
        <div>
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
            <div>
              <h2 className="hp-title text-[34px] sm:text-[44px]">Treatment options</h2>
              <p className="mt-4 text-[16.5px] leading-relaxed text-label-secondary">
                {x.approaches.length ? `Treatment usually combines approaches: ${x.approaches.map((a) => a.label.toLowerCase()).join(", ")}.` : "These are the treatments with evidence for this condition."} The right mix depends on the person, their age and what matters most to them, and is worked out with a clinician.
              </p>
              {goals.length > 0 && (
                <div className="mt-6">
                  <p className="text-[15px] font-semibold text-label-primary">What treatment aims for</p>
                  <ul className="mt-2 space-y-1.5 text-[14.5px] leading-snug text-label-secondary">
                    {goals.slice(0, 5).map((g) => (
                      <li key={g} className="flex gap-2.5">
                        <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-evergreen-500" />
                        {g}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/treatments/compare" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[14.5px] font-semibold text-label-primary ring-1 ring-separator hover:ring-evergreen-300">
                  Compare two treatments
                </Link>
                <Link href="/find-support" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[14.5px] font-semibold text-label-primary ring-1 ring-separator hover:ring-evergreen-300">
                  Find care
                </Link>
              </div>
            </div>
            <div className="space-y-7">
              <p className="text-[13.5px] leading-relaxed text-label-secondary">
                Treatments HeyPsych’s records connect to this condition, by kind.
                {anyApproved && (
                  <>
                    {" "}
                    <Check aria-hidden className="inline h-3.5 w-3.5 align-[-2px] text-evergreen-700" /> marks an FDA-approved use.
                  </>
                )}{" "}
                Off-label means a prescriber may use it for this outside its approval. A list is not a recommendation.
              </p>
              {byKind.map((g) => (
                <TreatmentGroup key={g.id} label={g.label} note={g.note} items={g.items} />
              ))}
            </div>
          </div>
          {x.approaches.length > 0 && (
            <div className="mt-14">
              <SubHeading id="approaches">Approaches in detail</SubHeading>
              <GroupCards groups={x.approaches} max={5} />
            </div>
          )}
        </div>
      ),
    });
  }

  if (x.selfHelp.length || x.warningSigns.length) {
    tabs.push({
      id: "support",
      label: "Coping and support",
      icon: "support",
      panel: (
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-14">
          <div>
            <h2 className="hp-title text-[34px] sm:text-[44px]">Coping and support</h2>
            <p className="mt-4 text-[16.5px] leading-relaxed text-label-secondary">Everyday strategies that people living with {short ?? name.toLowerCase()} and the people around them often find helpful. They work alongside treatment, not instead of it.</p>
            {x.selfHelp.length > 0 && (
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {x.selfHelp.map((s) => (
                  <li key={s} className="rounded-[18px] bg-white px-4 py-3.5 text-[14.5px] leading-snug text-label-primary ring-1 ring-separator">
                    {s}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-5">
            <div className="rounded-[24px] bg-terracotta-50 p-6">
              <LifeBuoy aria-hidden className="h-6 w-6 text-terracotta-700" />
              <p className="mt-3 text-[16px] font-semibold text-label-primary">If things feel unsafe</p>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-label-secondary">
                If you or someone you care about might act on thoughts of suicide or self-harm, call or text{" "}
                <a href="tel:988" className="font-semibold text-label-primary underline underline-offset-4">
                  988
                </a>{" "}
                (US, any time), or call 911 in an emergency.
              </p>
            </div>
            <div className="rounded-[24px] bg-ivory p-6">
              <p className="text-[16px] font-semibold text-label-primary">Support for families and carers</p>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-label-secondary">Helplines, organizations and groups, including for parents and partners.</p>
              <Link href="/resources/support-community" className="mt-3 inline-flex items-center gap-2 text-[14.5px] font-semibold text-evergreen-800 underline decoration-evergreen-200 underline-offset-4">
                Support and community <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      ),
    });
  }

  if (relatedConditions.length || relatedSymptoms.length) {
    tabs.push({
      id: "related",
      label: "Related",
      icon: "related",
      panel: (
        <div className="grid gap-10 lg:grid-cols-2">
          {relatedConditions.length > 0 && (
            <div>
              <h2 className="hp-title text-[30px] sm:text-[38px]">Often occurs with</h2>
              <p className="mt-2 text-[15px] text-label-secondary">Conditions that commonly occur alongside {short ?? name}.</p>
              <Links items={relatedConditions} />
            </div>
          )}
          {relatedSymptoms.length > 0 && (
            <div>
              <h2 className="hp-title text-[30px] sm:text-[38px]">Related symptoms</h2>
              <p className="mt-2 text-[15px] text-label-secondary">Start from what you are noticing.</p>
              <Links items={relatedSymptoms.map((s) => ({ name: s.name, href: `/symptoms/${s.slug}` }))} />
            </div>
          )}
        </div>
      ),
    });
  }

  const reviewed = props.lastReviewed ? new Date(props.lastReviewed).toLocaleDateString("en-US", { month: "long", year: "numeric" }) : null;

  return (
    <div className="bg-canvas">
      <header className="relative isolate overflow-hidden">
        <Waves tone={tone} seed={slug} className="absolute right-0 top-0 -z-10 h-[150px] w-full opacity-70 sm:h-[300px] sm:w-[66%] sm:opacity-95 [mask-image:linear-gradient(to_right,transparent,black_40%)]" />
        <div className="mx-auto max-w-[1320px] px-5 pb-8 pt-6 sm:px-8 sm:pt-8">
          <nav aria-label="Breadcrumb" className="text-[14px] text-label-tertiary">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link href="/browse" className="font-medium text-evergreen-700 hover:underline">
                  Reference
                </Link>
              </li>
              {category && (
                <>
                  <li aria-hidden>›</li>
                  <li>
                    <Link href={category.href} className="font-medium text-evergreen-700 hover:underline">
                      {category.title}
                    </Link>
                  </li>
                </>
              )}
              <li aria-hidden>›</li>
              <li aria-current="page" className="text-label-secondary">
                {short ?? name}
              </li>
            </ol>
          </nav>
          {/* The full name belongs to the heading (search engines and screen readers read it), set as a quieter second line under the short name. */}
          <h1 className="mt-6">
            <span className="hp-display block text-[56px] sm:text-[84px] lg:text-[100px]">{short ?? name}</span>
            {short && <span className="mt-2 block font-sans text-[20px] font-normal leading-snug tracking-normal text-label-secondary sm:text-[24px]">{name}</span>}
          </h1>
          {definition && <p className="mt-6 max-w-[48rem] text-[18px] leading-relaxed text-label-primary sm:text-[19px]">{definition}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-[13.5px] text-label-tertiary">
            {reviewed && (
              <span>
                Clinically reviewed {reviewed} ·{" "}
                <Link href="/about/review-methodology" className="underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
                  how we review
                </Link>
              </span>
            )}
            {props.sourceCount ? (
              <a href="#full-guide" className="inline-flex items-center gap-1.5 hover:text-label-secondary">
                <BookMarked aria-hidden className="h-3.5 w-3.5" /> {props.sourceCount} sources
              </a>
            ) : null}
            {pathFacts && <SaveToPath kind="condition" slug={slug} name={name} facts={pathFacts} relatedSymptoms={relatedSymptoms.map((s) => s.slug)} />}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-5 pb-6 sm:px-8">
        {tabs.length > 0 && <ReferenceTabs tabs={tabs} label={`${short ?? name}: topics`} />}
        <div className="mt-14 flex flex-col gap-4 border-t border-separator pt-6 text-[13.5px] text-label-tertiary sm:flex-row sm:items-center sm:justify-between">
          <p>Educational information to help you understand and ask questions. It is not a diagnosis.</p>
          <a href="#full-guide" className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
            Clinical detail and sources
          </a>
        </div>
      </div>
    </div>
  );
}
