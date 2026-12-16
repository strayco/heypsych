"use client";

/**
 * The landscape, read like an atlas: the six parts of a practice's work in
 * order, each area of work with who does it, and the platforms that run
 * most of a practice shown once by their footprint. Tailoring marks the
 * work that applies to a practice of a given shape, by the same relevance
 * rules Practice Architect uses; it never hides or reorders products.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, X } from "lucide-react";
import type { Landscape, LandscapeArea, LandscapeDomain, Relevance } from "@/domains/landscape/landscape";
import { relevanceFor } from "@/domains/landscape/landscape";
import type { PracticeProfile } from "@/domains/architect/schemas/practice-project";
import { formatDollars } from "@/domains/practice-economics";

type Shape = { size: "solo" | "group"; payment: "cash" | "both" | "insurance"; delivery: "in-person" | "hybrid" | "telehealth"; meds: boolean; testing: boolean };

const DEFAULT_SHAPE: Shape = { size: "solo", payment: "cash", delivery: "hybrid", meds: false, testing: false };

function profileOf(shape: Shape): PracticeProfile {
  return {
    roles: shape.meds ? ["psychiatrist"] : shape.testing ? ["psychologist"] : ["therapist"],
    size: shape.size === "solo" ? "solo" : "2-5",
    providerCount: shape.size === "solo" ? 1 : 3,
    states: [],
    delivery: shape.delivery,
    payment: shape.payment,
    services: ["psychotherapy", ...(shape.meds ? (["medication-management"] as const) : []), ...(shape.testing ? (["psychological-testing"] as const) : [])],
    stage: "new",
  };
}

function describe(shape: Shape): string {
  const size = shape.size === "solo" ? "solo" : "group";
  const kind = shape.meds ? "therapy and psychiatry" : shape.testing ? "therapy and testing" : "therapy";
  const pay = shape.payment === "cash" ? "private pay" : shape.payment === "insurance" ? "insurance" : "private pay and insurance";
  const where = shape.delivery === "in-person" ? "in person" : shape.delivery === "telehealth" ? "online only" : "in person and online";
  return `a ${size} ${kind} practice, ${pay}, ${where}`;
}

const RELEVANCE_WORDS: Record<Relevance, string> = {
  needed: "Part of your practice",
  optional: "Optional for you",
  "not-applicable": "Doesn’t apply",
};

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="text-[12px] font-medium text-label-tertiary">{label}</p>
      <div role="radiogroup" aria-label={label} className="mt-1.5 inline-flex flex-wrap gap-1 rounded-full bg-fill-quaternary p-1">
        {options.map(([v, text]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={`rounded-full px-3.5 py-1.5 text-[13.5px] transition-colors ${value === v ? "bg-white font-medium text-label-primary shadow-subtle" : "text-label-secondary hover:text-label-primary"}`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function Names({ slugs, landscape, max }: { slugs: string[]; landscape: Landscape; max?: number }) {
  const shown = max ? slugs.slice(0, max) : slugs;
  return (
    <>
      {shown.map((slug, i) => (
        <span key={slug}>
          {i > 0 && <span aria-hidden className="text-label-quaternary"> · </span>}
          <Link href={landscape.products[slug].href} className="text-label-primary underline decoration-separator underline-offset-[3px] hover:decoration-label-primary">
            {landscape.products[slug].name}
          </Link>
        </span>
      ))}
    </>
  );
}

function Area({ area, landscape, relevance }: { area: LandscapeArea; landscape: Landscape; relevance: Relevance | null }) {
  const [open, setOpen] = useState(false);
  const empty = area.specialists.length === 0 && area.platforms.length === 0 && area.partly.length === 0;
  const muted = relevance === "not-applicable";
  return (
    <li className={`grid gap-x-10 gap-y-2 border-t border-separator py-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] ${muted ? "opacity-45" : ""}`}>
      <div>
        <h3 data-heading="sans" className="text-[16px] font-semibold leading-snug text-label-primary">
          {area.name}
        </h3>
        <p className="mt-1 text-[14px] leading-snug text-label-secondary">{area.description}.</p>
        {relevance && <p className={`mt-1.5 text-[12.5px] font-medium ${relevance === "needed" ? "text-positive-700" : "text-label-tertiary"}`}>{RELEVANCE_WORDS[relevance]}</p>}
      </div>
      <div className="text-[14.5px] leading-relaxed">
        {empty ? (
          <p className="text-label-tertiary">No product in HeyPsych’s catalog does this yet; practices usually handle it directly.</p>
        ) : (
          <>
            {area.specialists.length > 0 && (
              <p>
                <span className="text-label-tertiary">{area.specialists.length === 1 ? "Specialist: " : "Specialists: "}</span>
                <Names slugs={area.specialists} landscape={landscape} />
              </p>
            )}
            {area.platforms.length > 0 && (
              <p className={area.specialists.length ? "mt-1" : ""}>
                <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="inline-flex items-center gap-1 text-left text-label-secondary hover:text-label-primary">
                  {area.platforms.length === 1 ? "One platform does this" : `${area.platforms.length} platforms do this`} as part of running the practice
                  <ChevronDown aria-hidden className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
                </button>
                {open && (
                  <span className="mt-1 block">
                    <Names slugs={area.platforms} landscape={landscape} />
                  </span>
                )}
              </p>
            )}
            {area.partly.length > 0 && (
              <p className="mt-1 text-label-secondary">
                <span className="text-label-tertiary">In part, or as a paid add-on: </span>
                <Names slugs={area.partly} landscape={landscape} />
              </p>
            )}
          </>
        )}
      </div>
    </li>
  );
}

function Domain({ domain, landscape, relevance }: { domain: LandscapeDomain; landscape: Landscape; relevance: ((id: LandscapeArea["capabilityId"]) => Relevance) | null }) {
  return (
    <section id={domain.id} aria-labelledby={`${domain.id}-title`} className="scroll-mt-28 pt-14 first:pt-0">
      <h2 id={`${domain.id}-title`} className="font-display text-[34px] leading-tight tracking-[-0.015em] text-label-primary sm:text-[40px]">
        {domain.title}
      </h2>
      <p className="mt-3 max-w-[44rem] text-[16.5px] leading-relaxed text-label-secondary">{domain.summary}</p>
      <ul className="mt-7 border-b border-separator">
        {domain.areas.map((area) => (
          <Area key={area.capabilityId} area={area} landscape={landscape} relevance={relevance ? relevance(area.capabilityId) : null} />
        ))}
      </ul>
      {domain.routes.map((route) => (
        <div key={route.id} className="mt-6 grid gap-x-10 gap-y-2 rounded-[18px] bg-surface-grouped/70 px-5 py-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-label-secondary">Another way</p>
            <h3 data-heading="sans" className="mt-1 text-[16px] font-semibold text-label-primary">
              <Link href={route.href} className="hover:underline">
                {route.name}
              </Link>
            </h3>
            <p className="mt-1 text-[14px] leading-snug text-label-secondary">{route.description}</p>
          </div>
          <p className="text-[14.5px] leading-relaxed">
            {route.products.map((p, i) => (
              <span key={p.slug}>
                {i > 0 && <span aria-hidden className="text-label-quaternary"> · </span>}
                <Link href={p.href} className="text-label-primary underline decoration-separator underline-offset-[3px] hover:decoration-label-primary">
                  {p.name}
                </Link>
              </span>
            ))}
          </p>
        </div>
      ))}
    </section>
  );
}

export function LandscapeView({ landscape }: { landscape: Landscape }) {
  const [shape, setShape] = useState<Shape | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Shape>(DEFAULT_SHAPE);
  const [active, setActive] = useState<string>(landscape.domains[0]?.id ?? "");

  const relevance = useMemo(() => {
    if (!shape) return null;
    const profile = profileOf(shape);
    return (id: LandscapeArea["capabilityId"]) => relevanceFor(id, profile);
  }, [shape]);

  const counts = useMemo(() => {
    if (!relevance) return null;
    const all = landscape.domains.flatMap((d) => d.areas.map((a) => relevance(a.capabilityId)));
    return { needed: all.filter((r) => r === "needed").length, total: all.length };
  }, [relevance, landscape]);

  // Which part is on screen, for the index.
  useEffect(() => {
    const els = landscape.domains.map((d) => document.getElementById(d.id)).filter((e): e is HTMLElement => !!e);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" }
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [landscape]);

  const architectHref = shape
    ? `/architect?plan=start&size=${shape.size}&payment=${shape.payment}&delivery=${shape.delivery}${shape.meds ? "&services=meds" : shape.testing ? "&services=testing" : ""}`
    : "/architect";

  return (
    <div>
      {/* Tailor ------------------------------------------------------------- */}
      <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px]">
        {shape ? (
          <>
            <p className="text-label-secondary">
              Marked for <strong className="font-semibold text-label-primary">{describe(shape)}</strong>
              {counts && <span className="text-label-tertiary"> · {counts.needed} of {counts.total} areas are part of it</span>}
            </p>
            <button type="button" onClick={() => { setDraft(shape); setEditing(true); }} className="font-medium text-accent-700 underline decoration-accent-border underline-offset-4">
              Change
            </button>
            <button type="button" onClick={() => setShape(null)} className="inline-flex items-center gap-1 text-label-tertiary hover:text-label-secondary">
              <X className="h-3.5 w-3.5" /> Clear
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-2 rounded-full border border-label-primary px-4 py-2 font-medium text-label-primary transition-colors hover:bg-label-primary hover:text-white"
          >
            Mark what applies to your practice <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>
      {editing && (
        <div className="mt-5 max-w-[46rem] rounded-[20px] border border-separator bg-white px-5 py-5 shadow-[0_10px_30px_rgba(74,67,54,0.07)]" role="group" aria-label="Your practice">
          <div className="grid gap-5 sm:grid-cols-2">
            <Segmented label="Clinicians" value={draft.size} options={[["solo", "Just me"], ["group", "A group"]]} onChange={(size) => setDraft({ ...draft, size })} />
            <Segmented label="Clients pay" value={draft.payment} options={[["cash", "Privately"], ["both", "Both"], ["insurance", "Insurance"]]} onChange={(payment) => setDraft({ ...draft, payment })} />
            <Segmented label="You see clients" value={draft.delivery} options={[["in-person", "In person"], ["hybrid", "Both"], ["telehealth", "Online"]]} onChange={(delivery) => setDraft({ ...draft, delivery })} />
            <Segmented
              label="You offer"
              value={draft.meds ? "meds" : draft.testing ? "testing" : "therapy"}
              options={[["therapy", "Therapy"], ["meds", "+ Medication"], ["testing", "+ Testing"]]}
              onChange={(v) => setDraft({ ...draft, meds: v === "meds", testing: v === "testing" })}
            />
          </div>
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={() => { setShape(draft); setEditing(false); }} className="rounded-full bg-label-primary px-5 py-2 text-[14px] font-medium text-white hover:bg-label-primary/90">
              Mark it
            </button>
            <button type="button" onClick={() => setEditing(false)} className="rounded-full px-4 py-2 text-[14px] text-label-secondary hover:text-label-primary">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Platforms ----------------------------------------------------------- */}
      <section aria-labelledby="platforms-title" className="mt-16">
        <h2 id="platforms-title" className="font-display text-[28px] leading-tight text-label-primary">
          The platforms that run most of a practice
        </h2>
        <p className="mt-2 max-w-[44rem] text-[15.5px] leading-relaxed text-label-secondary">
          Each does some of the work fully in at least three of the four parts a client passes through (starting care, staying in touch, delivering care, getting paid). They are listed once here, not in every row below. Each bar shows how much of that part’s work the platform does fully, by HeyPsych’s records. Prices are the lowest published plan for one clinician, a month.
        </p>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[560px] text-[14.5px]">
            <thead>
              <tr className="text-left text-[12px] uppercase tracking-[0.07em] text-label-tertiary">
                <th scope="col" className="py-2 pr-4 font-semibold">Platform</th>
                {landscape.domains.map((d) => (
                  <th key={d.id} scope="col" className="w-[5.5rem] px-1 py-2 text-center align-bottom text-[11px] font-semibold leading-tight">
                    {d.title}
                  </th>
                ))}
                <th scope="col" className="py-2 pl-4 text-right font-semibold">From</th>
              </tr>
            </thead>
            <tbody>
              {landscape.platforms.map((slug) => {
                const p = landscape.products[slug];
                return (
                  <tr key={slug} className="border-t border-separator">
                    <th scope="row" className="py-2.5 pr-4 text-left font-medium">
                      <Link href={p.href} className="text-label-primary hover:underline">
                        {p.name}
                      </Link>
                    </th>
                    {landscape.domains.map((d) => {
                      const share = p.share[d.id] ?? 0;
                      const parts = d.capabilities.length;
                      const done = Math.round(share * parts);
                      return (
                        <td key={d.id} className="py-2.5 text-center">
                          <span role="img" aria-label={`${d.title}: does ${done} of ${parts} parts fully`} className="relative inline-block h-2 w-10 overflow-hidden rounded-full bg-fill-tertiary align-middle">
                            <span className="absolute inset-y-0 left-0 rounded-full bg-label-primary/75" style={{ width: `${Math.round(share * 100)}%` }} />
                          </span>
                        </td>
                      );
                    })}
                    <td className="py-2.5 pl-4 text-right tabular-nums text-label-secondary">
                      {p.monthlyCents !== null ? `${formatDollars(p.monthlyCents)}/mo` : p.priceNote === "quote" ? "Quote" : "Not published"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* The work ------------------------------------------------------------- */}
      {/* One column that never grows past the screen on a phone: the index scrolls inside it. */}
      <div className="mt-20 grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Parts of the work" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <ol className="flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none] lg:flex-col lg:gap-0 lg:overflow-visible [&::-webkit-scrollbar]:hidden">
            {landscape.domains.map((d) => {
              const needed = relevance ? d.areas.filter((a) => relevance(a.capabilityId) === "needed").length : null;
              return (
                <li key={d.id} className="shrink-0">
                  <a
                    href={`#${d.id}`}
                    aria-current={active === d.id ? "true" : undefined}
                    className={`flex items-baseline justify-between gap-3 rounded-full px-3 py-1.5 text-[14px] transition-colors lg:rounded-none lg:border-l-2 lg:px-4 lg:py-2 ${
                      active === d.id ? "bg-fill-quaternary font-semibold text-label-primary lg:border-label-primary lg:bg-transparent" : "text-label-secondary hover:text-label-primary lg:border-transparent"
                    }`}
                  >
                    {d.title}
                    <span className="hidden text-[12px] font-normal tabular-nums text-label-tertiary lg:inline">{needed !== null ? `${needed}/${d.areas.length}` : d.areas.length}</span>
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>
        <div className="min-w-0">
          {landscape.domains.map((d) => (
            <Domain key={d.id} domain={d} landscape={landscape} relevance={relevance} />
          ))}

          <section aria-labelledby="next-title" className="mt-20 border-t border-label-primary/80 pt-10">
            <h2 id="next-title" className="font-display text-[30px] leading-tight text-label-primary">
              Put it to work
            </h2>
            <div className="mt-6 grid gap-8 sm:grid-cols-2">
              <div>
                <p className="text-[16px] leading-relaxed text-label-secondary">Practice Architect works out which of this your practice needs, the complete setups that cover it, and what the practice would earn, cost and take to open.</p>
                <Link href={architectHref} className="mt-4 inline-flex items-center gap-2 rounded-full bg-label-primary px-5 py-2.5 text-[14.5px] font-medium text-white hover:bg-label-primary/90">
                  Open Practice Architect <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              <div>
                <p className="text-[16px] leading-relaxed text-label-secondary">Compare products by the job they do, with reviewers’ notes on which practices each suits, prices and business associate agreement status.</p>
                <Link href="/tools/for-clinicians" className="mt-4 inline-flex items-center gap-2 rounded-full border border-label-primary px-5 py-2.5 text-[14.5px] font-medium text-label-primary hover:bg-label-primary hover:text-white">
                  Practice software by job <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
