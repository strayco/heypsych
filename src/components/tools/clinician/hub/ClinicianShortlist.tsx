"use client";

/**
 * The practice-software instrument: choose the job you need done and the
 * kind of practice you run, and see the products our reviewers positioned
 * for it, each with the note that says why, its published price and BAA
 * status. Everything else in the job stays listed, compactly, beneath.
 *
 * Deterministic and record-only (see clinician-hub/model.ts). The chosen
 * practice is remembered in this browser (`localStorage`) for convenience and
 * is never sent anywhere. `?job=` and `?practice=` in the URL preselect, so
 * retired audience pages can redirect straight into a filtered view.
 */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import type { PositioningSegment } from "@/lib/schemas/clinician-tool-v4";
import type { HubProduct, JobView } from "@/domains/tools/clinician-hub/model";
import { PRACTICE_LABELS, suitedFor } from "@/domains/tools/clinician-hub/model";
import { ProductMonogram } from "@/components/catalog/ProductChip";
import { SponsoredCard } from "@/components/commercial/SponsoredCard";
import type { SponsoredPlacement } from "@/lib/commercial/placements";
import { jobVisual } from "@/components/care/job-visuals";
import { TONES, type CareTone } from "@/components/care/tones";

const STORAGE_KEY = "hp:clinician-practice";

function isPractice(value: string | null): value is PositioningSegment {
  return Boolean(value && value in PRACTICE_LABELS);
}

function readStored(): PositioningSegment | null {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return isPractice(v) ? v : null;
  } catch {
    return null;
  }
}

function writeStored(value: PositioningSegment | null) {
  try {
    if (value) window.localStorage.setItem(STORAGE_KEY, value);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage unavailable (private window, blocked): the choice just isn't kept.
  }
}

const chip = (on: boolean) =>
  `inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-4 text-[14px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas motion-reduce:transition-none ${
    on ? "bg-evergreen-800 text-white" : "bg-white text-label-primary ring-1 ring-separator hover:ring-label-tertiary"
  }`;

// ---------------------------------------------------------------------------
// Facts every product shows the same way

const BAA_TEXT = { yes: "Signs a BAA", no: "No BAA", unknown: "BAA not stated", na: null } as const;

/** The published price as the record states it; a missing price is never shown as free or $0. */
function priceText(p: HubProduct): string {
  return p.price ?? "Price not published";
}

function Baa({ product }: { product: HubProduct }) {
  const text = BAA_TEXT[product.baa];
  if (!text) return null;
  return (
    <span className={`inline-flex items-center gap-1 text-[13px] ${product.baa === "yes" ? "font-medium text-botanical-700" : "text-label-tertiary"}`}>
      {product.baa === "yes" && <Check aria-hidden className="h-3.5 w-3.5" strokeWidth={2.5} />}
      {text}
    </span>
  );
}

function FreeOption({ product }: { product: HubProduct }) {
  if (!product.freeOption || /free/i.test(product.price ?? "")) return null;
  return <span className="text-[13px] text-label-secondary">Free option</span>;
}

// ---------------------------------------------------------------------------
// A pick: the reviewer's reason, large, on the job's colour

function PickCard({ product, practice, tone }: { product: HubProduct; practice: PositioningSegment; tone: CareTone }) {
  const note = product.fit.find((f) => f.id === practice)?.note ?? product.summary;
  const t = TONES[tone];
  return (
    <li className={`group relative flex flex-col rounded-[24px] p-5 ring-1 ring-transparent transition-shadow duration-200 hover:shadow-elevated sm:p-6 ${t.ground}`}>
      <div className="flex items-center gap-3">
        <ProductMonogram slug={product.slug} name={product.name} size={44} />
        <div className="min-w-0">
          <h4 className="text-[18px] font-semibold leading-tight text-label-primary">
            <Link
              href={product.href}
              className="after:absolute after:inset-0 after:rounded-[24px] after:content-[''] group-hover:text-evergreen-800 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-accent"
            >
              {product.name}
            </Link>
          </h4>
          {product.company && product.company !== product.name && <p className="truncate text-[13px] text-label-tertiary">{product.company}</p>}
        </div>
      </div>
      {note && (
        <p className="mt-4 text-[16px] leading-relaxed text-label-primary">
          <span className="sr-only">Why it suits this practice: </span>
          {note}
        </p>
      )}
      <div className="mt-auto pt-5">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-t border-black/[0.07] pt-4">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-label-tertiary">Published price</p>
            <p className="mt-0.5 text-[15.5px] font-semibold leading-snug text-label-primary">{priceText(product)}</p>
          </div>
          <div className="flex flex-col items-end gap-0.5 text-right">
            <Baa product={product} />
            <FreeOption product={product} />
          </div>
        </div>
        <Link
          href={product.alternativesHref}
          prefetch={false}
          className="relative z-10 mt-3 inline-flex min-h-[32px] items-center text-[13.5px] font-medium text-label-secondary underline decoration-separator-opaque underline-offset-4 hover:text-label-primary hover:decoration-label-primary focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Alternatives to {product.name}
        </Link>
      </div>
    </li>
  );
}

// ---------------------------------------------------------------------------
// The ledger: every product in the job, compactly, in one panel

function LedgerRow({ product, single = false }: { product: HubProduct; single?: boolean }) {
  const suits = product.fit.map((f) => f.label);
  return (
    <li
      className={`group relative grid grid-cols-[40px_minmax(0,1fr)] gap-x-3.5 border-t border-separator px-4 py-4 first:border-t-0 sm:grid-cols-[40px_minmax(0,1fr)_minmax(0,12rem)] sm:px-5 ${
        single ? "" : "lg:odd:border-r lg:[&:nth-child(2)]:border-t-0"
      }`}
    >
      <ProductMonogram slug={product.slug} name={product.name} size={40} />
      <div className="min-w-0">
        <h4 className="text-[16px] font-semibold leading-snug text-label-primary">
          <Link
            href={product.href}
            className="after:absolute after:inset-0 after:content-[''] group-hover:text-evergreen-800 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-accent"
          >
            {product.name}
          </Link>
        </h4>
        {/* On a phone the price and BAA sit under the name, in one line. */}
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 sm:hidden">
          <span className="text-[14px] font-semibold text-label-primary">{priceText(product)}</span>
          <Baa product={product} />
        </p>
        {product.summary && <p className="mt-1 line-clamp-2 text-[14px] leading-snug text-label-secondary">{product.summary}</p>}
        {suits.length > 0 && (
          <p className="mt-1.5 hidden text-[12.5px] leading-snug text-label-tertiary sm:block">
            <span className="font-medium">Suits</span> {suits.join(" · ")}
          </p>
        )}
      </div>
      <div className="col-start-3 hidden flex-col items-end gap-y-1 text-right sm:flex">
        <p className="text-[14px] font-semibold leading-snug text-label-primary">{priceText(product)}</p>
        <Baa product={product} />
        <FreeOption product={product} />
        <Link
          href={product.alternativesHref}
          prefetch={false}
          className="relative z-10 inline-flex min-h-[28px] items-center text-[13px] text-label-tertiary underline decoration-separator-opaque underline-offset-4 hover:text-label-primary focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          Alternatives<span className="sr-only"> to {product.name}</span>
        </Link>
      </div>
    </li>
  );
}

function groupsOf(products: HubProduct[], job: JobView) {
  return job.subgroups
    ? [
        ...job.subgroups.map((g) => ({ ...g, items: products.filter((p) => p.subgroup === g.id) })),
        { id: "other", label: "Other", items: products.filter((p) => !job.subgroups!.some((g) => g.id === p.subgroup)) },
      ].filter((g) => g.items.length > 0)
    : [{ id: "all", label: null as string | null, items: products }];
}

function Ledger({ products, job }: { products: HubProduct[]; job: JobView }) {
  const groups = groupsOf(products, job);
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <div key={group.id}>
          {group.label && groups.length > 1 && <h4 className="hp-eyebrow mb-2.5">{group.label}</h4>}
          <ul className={`grid overflow-hidden rounded-[24px] bg-white ring-1 ring-separator ${group.items.length > 1 ? "lg:grid-cols-2" : "lg:w-1/2"}`}>
            {group.items.map((product) => (
              <LedgerRow key={product.slug} product={product} single={group.items.length === 1} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Jobs

function JobTile({ job, selected, onSelect, feature }: { job: JobView; selected: boolean; onSelect: () => void; feature: boolean }) {
  const v = jobVisual(job.slug);
  const t = TONES[v.tone];
  const Icon = v.icon;
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`group flex h-full w-full flex-col items-start rounded-[22px] p-4 text-left transition-[background-color,box-shadow,transform] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas motion-reduce:transition-none sm:p-5 ${
        selected ? "bg-evergreen-800 shadow-elevated" : `${t.ground} ring-1 ring-transparent hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 ${t.ring}`
      }`}
    >
      <span className={`flex h-10 w-10 items-center justify-center rounded-[14px] ${selected ? "bg-white/[0.12] text-botanical-200" : `${t.well} ${t.icon}`}`}>
        <Icon aria-hidden className="h-5 w-5" />
      </span>
      <span className={`mt-4 text-[16px] font-semibold leading-snug sm:text-[17px] ${selected ? "text-white" : "text-label-primary"}`}>{job.name}</span>
      <span className={`mt-1 text-[13px] leading-snug ${selected ? "text-white/75" : "text-label-secondary"}`}>
        {job.kind} · {job.products.length}
      </span>
      {feature && <span className={`mt-3 hidden max-w-[30rem] text-[14.5px] leading-relaxed lg:block ${selected ? "text-white/80" : "text-label-secondary"}`}>{job.line}</span>}
    </button>
  );
}

// ---------------------------------------------------------------------------

export function ClinicianShortlist({
  jobs,
  initialJob,
  showJobs,
  placement = null,
}: {
  jobs: JobView[];
  placement?: SponsoredPlacement | null;
  initialJob: string;
  /** Show the job picker (the hub). A job page shows only its own job. */
  showJobs: boolean;
}) {
  const [jobSlug, setJobSlug] = useState(initialJob);
  const [practice, setPractice] = useState<PositioningSegment | null>(null);

  // Preselect from the URL first, then from this browser's last choice.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("practice");
    const job = params.get("job");
    if (showJobs && job && jobs.some((j) => j.slug === job)) setJobSlug(job);
    if (isPractice(fromUrl)) setPractice(fromUrl);
    else setPractice(readStored());
  }, [jobs, showJobs]);

  const job = jobs.find((j) => j.slug === jobSlug) ?? jobs[0];
  const active = practice && job.practices.some((p) => p.id === practice) ? practice : null;
  const visual = jobVisual(job.slug);
  const JobIcon = visual.icon;

  const { suited, others } = useMemo(() => {
    if (!active) return { suited: [] as HubProduct[], others: job.products };
    const s = suitedFor(job, active);
    const ids = new Set(s.map((p) => p.slug));
    return { suited: s, others: job.products.filter((p) => !ids.has(p.slug)) };
  }, [job, active]);

  function choosePractice(next: PositioningSegment | null) {
    setPractice(next);
    writeStored(next);
  }

  function chooseJob(next: string) {
    setJobSlug(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("job", next);
      window.history.replaceState(null, "", url);
    } catch {
      // Non-essential.
    }
  }

  const practiceLabel = active ? PRACTICE_LABELS[active].toLowerCase() : "";

  return (
    <div>
      {showJobs && (
        <section aria-labelledby="jobs-title">
          <h2 id="jobs-title" className="hp-heading text-[28px] sm:text-[34px]">
            What do you need done?
          </h2>
          <div
            role="group"
            aria-label="Jobs"
            className="-mx-5 mt-5 flex snap-x snap-mandatory scroll-px-5 gap-2.5 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:mx-0 sm:mt-6 sm:grid sm:grid-cols-3 sm:gap-3 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-5 [&::-webkit-scrollbar]:hidden"
          >
            {jobs.map((j, i) => (
              <div key={j.slug} className={`w-[10.5rem] shrink-0 snap-start sm:w-auto ${i === 0 ? "sm:col-span-3 lg:col-span-2" : ""}`}>
                <JobTile job={j} selected={j.slug === job.slug} onSelect={() => chooseJob(j.slug)} feature={i === 0} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="practice-title" className={showJobs ? "mt-12 sm:mt-14" : ""}>
        {showJobs && (
          <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-separator pb-5">
            <div className="flex items-center gap-3.5">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] ${TONES[visual.tone].well} ${TONES[visual.tone].icon}`}>
                <JobIcon aria-hidden className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[13px] font-medium text-label-tertiary">{job.kind}</p>
                <p className="text-[20px] font-semibold leading-tight text-label-primary sm:text-[22px]">{job.name}</p>
              </div>
            </div>
            <Link
              href={`/tools/for-clinicians/${job.slug}`}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              More on {job.kind} <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </div>
        )}
        <h2 id="practice-title" className={showJobs ? "text-[17px] font-semibold text-label-primary" : "hp-heading text-[26px] sm:text-[30px]"} data-heading={showJobs ? "sans" : undefined}>
          What kind of practice is it?
        </h2>
        {job.practices.length > 0 ? (
          <div
            role="group"
            aria-label="Kinds of practice"
            className="-mx-5 mt-3.5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
          >
            <button type="button" aria-pressed={!active} onClick={() => choosePractice(null)} className={chip(!active)}>
              Show all
            </button>
            {job.practices.map((p) => (
              <button key={p.id} type="button" aria-pressed={active === p.id} onClick={() => choosePractice(active === p.id ? null : p.id)} className={chip(active === p.id)}>
                {p.label}
                <span aria-hidden className={`text-[12.5px] tabular-nums ${active === p.id ? "text-white/65" : "text-label-tertiary"}`}>
                  {p.count}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-[15px] text-label-secondary">Our reviewers haven&rsquo;t positioned these products by practice yet.</p>
        )}
        <p className="mt-2.5 text-[13px] text-label-tertiary">
          Numbers show how many products our reviewers positioned for each. Remembered in this browser only; nothing you choose is sent to us.
        </p>
      </section>

      {placement && (
        <div className="mt-8">
          <SponsoredCard placement={placement} source={`clinician-${job.slug}`} />
        </div>
      )}

      <div aria-live="polite" className="mt-8">
        {active ? (
          <>
            <h3 className="text-[20px] font-semibold leading-tight text-label-primary sm:text-[22px]">
              {suited.length > 0
                ? `${suited.length} ${suited.length === 1 ? "pick" : "picks"} for ${practiceLabel} practices`
                : `Nothing here was positioned for ${practiceLabel} practices`}
            </h3>
            <p className="mt-1 text-[13.5px] text-label-tertiary">Each note is our reviewers&rsquo; reason, from the product&rsquo;s record. Prices and BAA status are what each vendor publishes.</p>
            {suited.length > 0 && (
              <ul className={`mt-5 grid gap-3 sm:grid-cols-2 ${suited.length >= 3 ? "lg:grid-cols-3" : ""}`}>
                {suited.map((product) => (
                  <PickCard key={product.slug} product={product} practice={active} tone={visual.tone} />
                ))}
              </ul>
            )}
            {others.length > 0 && (
              <div className="mt-10">
                <h3 className="text-[16px] font-semibold text-label-secondary">Also in {job.kind}</h3>
                <div className="mt-3">
                  <Ledger products={others} job={job} />
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <h3 className="text-[20px] font-semibold leading-tight text-label-primary sm:text-[22px]">
              {job.products.length} {job.products.length === 1 ? "product" : "products"}
              <span className="sr-only"> in {job.kind}</span>
            </h3>
            <p className="mt-1 max-w-[46rem] text-[13.5px] text-label-tertiary">
              Listed by how many kinds of practice our reviewers positioned each for, then A&ndash;Z. Choose your kind of practice above to see their picks and why.
            </p>
            <div className="mt-5">
              <Ledger products={others} job={job} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
