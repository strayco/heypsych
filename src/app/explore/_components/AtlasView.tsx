"use client";

/**
 * The atlas of practice work.
 *
 * At a glance: four stages a client passes through, each with the areas of
 * work a clinician would name. Choosing an area opens it beneath the board:
 * the parts of that work, what must be true before choosing a tool, the
 * specialists that do it with their published prices, the platforms that
 * include it, other routes, and a way to compare options for a real
 * practice in Practice Architect. Tailoring marks the work that applies to
 * a practice of a given shape, by the same relevance rules Architect uses;
 * it never hides or reorders products. On a phone, a stage at a time, with
 * each area in a sheet.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioLines,
  BarChart3,
  Calculator,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  CreditCard,
  FileText,
  Gauge,
  GraduationCap,
  Lock,
  MessageSquare,
  Network,
  Pill,
  Receipt,
  ShieldCheck,
  Signpost,
  SlidersHorizontal,
  Users,
  Video,
  X,
} from "lucide-react";
import type { Atlas, AtlasArea, AreaIcon, StageId } from "@/domains/landscape/atlas";
import { areaForCapability } from "@/domains/landscape/atlas";
import { relevanceFor, type Relevance } from "@/domains/landscape/landscape";
import type { PracticeProfile } from "@/domains/architect/schemas/practice-project";
import { formatDollars } from "@/domains/practice-economics";
import { ProductChip } from "@/components/catalog/ProductChip";

const ICONS: Record<AreaIcon, React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>> = {
  signpost: Signpost,
  calendar: CalendarDays,
  clipboard: ClipboardList,
  file: FileText,
  audio: AudioLines,
  video: Video,
  pill: Pill,
  gauge: Gauge,
  message: MessageSquare,
  network: Network,
  card: CreditCard,
  receipt: Receipt,
  shield: ShieldCheck,
  calculator: Calculator,
  users: Users,
  lock: Lock,
  chart: BarChart3,
  cap: GraduationCap,
};

const TONE: Record<StageId, { zone: string; badge: string; dot: string }> = {
  access: { zone: "bg-botanical-50", badge: "bg-botanical-100 text-botanical-800", dot: "bg-botanical-400" },
  care: { zone: "bg-mist-50", badge: "bg-mist-100 text-mist-700", dot: "bg-mist-400" },
  paid: { zone: "bg-terracotta-50", badge: "bg-terracotta-100 text-terracotta-700", dot: "bg-terracotta-300" },
  run: { zone: "bg-teal-50", badge: "bg-teal-100 text-teal-700", dot: "bg-teal-400" },
};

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

/** An area applies if any of its parts does. */
function areaRelevance(area: AtlasArea, profile: PracticeProfile): Relevance {
  if (area.parts.length === 0) return "needed";
  const r = area.parts.map((p) => relevanceFor(p.id, profile));
  return r.includes("needed") ? "needed" : r.includes("optional") ? "optional" : "not-applicable";
}

function priceText(atlas: Atlas, slug: string): string {
  const p = atlas.products[slug];
  if (p.monthlyCents !== null) return p.monthlyCents === 0 ? "Free plan" : `From ${formatDollars(p.monthlyCents)}/mo`;
  return p.priceNote === "quote" ? "Price by quote" : "Price not published";
}

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="text-[12px] font-medium text-label-tertiary">{label}</p>
      <div role="radiogroup" aria-label={label} className="mt-1.5 inline-flex flex-wrap gap-1 rounded-full bg-fill-quaternary p-1">
        {options.map(([v, text]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={`rounded-full px-3.5 py-1.5 text-[13.5px] transition-colors ${value === v ? "bg-white font-medium text-label-primary shadow-subtle" : "text-label-secondary hover:text-label-primary"}`}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

function AreaDetail({ area, atlas, relevance }: { area: AtlasArea; atlas: Atlas; relevance: ((id: AtlasArea["parts"][number]["id"]) => Relevance) | null }) {
  const Icon = ICONS[area.icon];
  const tone = TONE[area.stage];
  const money = (c: number) => (c === 0 ? "free" : formatDollars(c));
  const range =
    area.price.low !== null
      ? area.price.high !== null && area.price.high > area.price.low
        ? `Specialists here start from ${money(area.price.low)} to ${money(area.price.high)} a month for one clinician, at their lowest published plans${area.price.unknown ? `; ${area.price.unknown} ${area.price.unknown === 1 ? "has" : "have"} no published price` : ""}`
        : `Specialists here start at ${money(area.price.low)} a month for one clinician, at the lowest published plan`
      : null;
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <div>
        <div className="flex items-center gap-4">
          <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-[18px] ${tone.badge}`}>
            <Icon aria-hidden className="h-6 w-6" />
          </span>
          <h2 className="hp-title text-[32px] sm:text-[38px]">{area.title}</h2>
        </div>
        <p className="hp-lede mt-4">{area.summary}</p>
        {area.parts.length > 0 && (
          <>
            <h3 className="hp-eyebrow mt-8">The work</h3>
            <ul className="mt-3 space-y-3">
              {area.parts.map((p) => {
                const r = relevance?.(p.id);
                return (
                  <li key={p.id} className={`flex gap-3 ${r === "not-applicable" ? "opacity-50" : ""}`}>
                    <span className={`mt-[7px] h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />
                    <span>
                      <span className="block text-[15px] font-medium text-label-primary">
                        {p.name}
                        {r && r !== "needed" && <span className="ml-2 text-[12.5px] font-normal text-label-tertiary">{r === "optional" ? "optional for you" : "not part of your practice"}</span>}
                      </span>
                      <span className="block text-[13.5px] leading-snug text-label-secondary">{p.description}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {area.requirements && area.requirements.length > 0 && (
          <div className="mt-8 rounded-[20px] bg-ivory px-5 py-4">
            <h3 className="text-[13.5px] font-semibold text-label-primary">Before choosing</h3>
            <ul className="mt-1.5 space-y-1.5 text-[13.5px] leading-snug text-label-secondary">
              {area.requirements.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div>
        <h3 className="hp-eyebrow">{area.specialists.length ? `Specialist tools · ${area.specialists.length}` : "Specialist tools"}</h3>
        {area.specialists.length ? (
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {area.specialists.map((slug) => (
              <li key={slug}>
                <ProductChip slug={slug} name={atlas.products[slug].name} href={atlas.products[slug].href} meta={priceText(atlas, slug)} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[14px] text-label-secondary">{area.platforms.length ? "No tool in HeyPsych’s catalog does only this; it comes inside the platforms below." : "No product in HeyPsych’s catalog does this yet; practices usually handle it directly."}</p>
        )}
        {range && <p className="mt-3 text-[12.5px] leading-snug text-label-tertiary">{range}. Plans differ in what they include.</p>}

        {area.platforms.length > 0 && (
          <>
            <h3 className="hp-eyebrow mt-7">Inside platforms · {area.platforms.length}</h3>
            <p className="mt-2 text-[14px] leading-relaxed text-label-secondary">
              {area.platforms.map((slug, i) => (
                <span key={slug}>
                  {i > 0 && ", "}
                  <Link href={atlas.products[slug].href} className="text-label-primary underline decoration-separator-opaque underline-offset-4 hover:decoration-label-primary">
                    {atlas.products[slug].name}
                  </Link>
                </span>
              ))}
            </p>
          </>
        )}
        {area.partly.length > 0 && (
          <>
            <h3 className="hp-eyebrow mt-6">In part</h3>
            <p className="mt-2 text-[13.5px] leading-relaxed text-label-secondary">
              {area.partly.map((slug, i) => (
                <span key={slug}>
                  {i > 0 && ", "}
                  <Link href={atlas.products[slug].href} className="hover:text-label-primary hover:underline">
                    {atlas.products[slug].name}
                  </Link>
                </span>
              ))}
              <span className="text-label-tertiary"> (a limited version, or a paid add-on)</span>
            </p>
          </>
        )}
        {area.routesResolved.map((route) => (
          <div key={route.id} className="mt-6 rounded-[20px] border border-separator px-5 py-4">
            <h3 className="text-[14px] font-semibold text-label-primary">Another way: {route.name.toLowerCase()}</h3>
            <p className="mt-1 text-[13.5px] leading-snug text-label-secondary">{route.description}</p>
            {route.products.length > 0 && (
              <p className="mt-2 text-[13.5px] text-label-secondary">
                {route.products.slice(0, 8).map((p, i) => (
                  <span key={p.slug}>
                    {i > 0 && ", "}
                    <Link href={p.href} className="text-label-primary hover:underline">
                      {p.name}
                    </Link>
                  </span>
                ))}
              </p>
            )}
          </div>
        ))}

        <div className="mt-8 flex flex-wrap gap-2.5">
          {area.job && (
            <Link href={chooseHref(area)} className="inline-flex items-center gap-2 rounded-full bg-evergreen-700 px-5 py-2.5 text-[14px] font-semibold text-white transition-colors hover:bg-evergreen-800">
              Compare options for my practice <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          )}
          <Link href="/tools/for-clinicians" className="inline-flex items-center gap-2 rounded-full border border-separator-opaque bg-white px-5 py-2.5 text-[14px] font-medium text-label-primary hover:border-label-quaternary">
            Reviewed practice software
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Practice Architect, choosing a tool for this area's job; work only some practices do carries the shape that does it. */
function chooseHref(area: AtlasArea): string {
  const shape = area.id === "prescribing" ? "&services=meds" : area.id === "insurance" ? "&payment=both" : "";
  return `/architect?plan=choose-tool&job=${area.job}${shape}`;
}

export function AtlasView({ atlas }: { atlas: Atlas }) {
  const allAreas = useMemo(() => atlas.stages.flatMap((s) => s.areas), [atlas]);
  const [selected, setSelected] = useState<string>("records");
  const [mobileStage, setMobileStage] = useState<StageId>("access");
  const [sheet, setSheet] = useState<string | null>(null);
  const [shape, setShape] = useState<Shape | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Shape>(DEFAULT_SHAPE);
  const boardRef = useRef<HTMLDivElement>(null);

  const profile = useMemo(() => (shape ? profileOf(shape) : null), [shape]);
  const relevance = useMemo(() => (profile ? (id: AtlasArea["parts"][number]["id"]) => relevanceFor(id, profile) : null), [profile]);
  const area = allAreas.find((a) => a.id === selected) ?? allAreas[0];
  const stageIndex = atlas.stages.findIndex((s) => s.id === area.stage);

  // Deep links: /explore#insurance or /explore#ai-documentation-scribe open that area.
  useEffect(() => {
    const open = () => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      if (!h) return;
      const id = allAreas.some((a) => a.id === h) ? h : areaForCapability(h);
      if (!id) return;
      setSelected(id);
      const a = allAreas.find((x) => x.id === id);
      if (a) setMobileStage(a.stage);
      if (window.matchMedia("(max-width: 1023px)").matches) setSheet(id);
      boardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [allAreas]);

  useEffect(() => {
    document.body.style.overflow = sheet ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [sheet]);

  const detailRef = useRef<HTMLElement>(null);
  const choose = (id: string) => {
    setSelected(id);
    history.replaceState(null, "", `#${id}`);
    // The detail opens below the board: bring its top into view so the choice visibly opens something.
    window.requestAnimationFrame(() => {
      const el = detailRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      if (top > window.innerHeight * 0.6 || top < 80) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: window.scrollY + top - 96, behavior: reduce ? "auto" : "smooth" });
      }
    });
  };

  const tile = (a: AtlasArea, onClick: () => void, isSelected: boolean) => {
    const Icon = ICONS[a.icon];
    const r = profile ? areaRelevance(a, profile) : null;
    const count = new Set([...a.specialists, ...a.platforms]).size;
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={isSelected}
        className={`group flex w-full items-start gap-3 rounded-[16px] px-3.5 py-3 text-left transition-[background-color,box-shadow,opacity] duration-200 ${
          isSelected ? "bg-evergreen-800 text-white shadow-elevated" : "bg-white text-label-primary shadow-subtle ring-1 ring-black/[0.04] hover:shadow-elevated"
        } ${r === "not-applicable" && !isSelected ? "opacity-45" : ""}`}
      >
        <Icon aria-hidden className={`mt-0.5 h-5 w-5 shrink-0 ${isSelected ? "text-botanical-200" : "text-label-secondary"}`} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="text-[15px] font-semibold leading-tight">{a.title}</span>
            <span className={`shrink-0 text-[12px] tabular-nums ${isSelected ? "text-white/60" : "text-label-tertiary"}`}>{count ? count : a.routesResolved.length ? "routes" : "—"}</span>
          </span>
          <span className={`mt-0.5 block truncate text-[12.5px] leading-snug ${isSelected ? "text-white/75" : "text-label-secondary"}`}>
            {r && r !== "needed" ? (r === "optional" ? "Optional for your practice" : "Not part of your practice") : a.summary}
          </span>
        </span>
      </button>
    );
  };

  return (
    <div>
      {/* Tailor ------------------------------------------------------------------ */}
      <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px]">
        {shape ? (
          <>
            <p className="text-label-secondary">
              Marked for <strong className="font-semibold text-label-primary">{describe(shape)}</strong>
            </p>
            <button type="button" onClick={() => { setDraft(shape); setEditing(true); }} className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4">
              Change
            </button>
            <button type="button" onClick={() => setShape(null)} className="inline-flex items-center gap-1 text-label-tertiary hover:text-label-secondary">
              <X aria-hidden className="h-3.5 w-3.5" /> Clear
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-2 rounded-full bg-evergreen-800 px-4 py-2.5 text-[14.5px] font-medium text-white transition-colors hover:bg-evergreen-900">
            <SlidersHorizontal aria-hidden className="h-4 w-4" /> Tailor to my practice
          </button>
        )}
      </div>
      {editing && (
        <div className="hp-panel-in mt-4 max-w-[46rem] rounded-[22px] border border-separator bg-white px-5 py-5 shadow-elevated" role="group" aria-label="Your practice">
          <div className="grid gap-5 sm:grid-cols-2">
            <Segmented label="Clinicians" value={draft.size} options={[["solo", "Just me"], ["group", "A group"]]} onChange={(size) => setDraft({ ...draft, size })} />
            <Segmented label="Clients pay" value={draft.payment} options={[["cash", "Privately"], ["both", "Both"], ["insurance", "Insurance"]]} onChange={(payment) => setDraft({ ...draft, payment })} />
            <Segmented label="You see clients" value={draft.delivery} options={[["in-person", "In person"], ["hybrid", "Both"], ["telehealth", "Online"]]} onChange={(delivery) => setDraft({ ...draft, delivery })} />
            <Segmented label="You offer" value={draft.meds ? "meds" : draft.testing ? "testing" : "therapy"} options={[["therapy", "Therapy"], ["meds", "+ Medication"], ["testing", "+ Testing"]]} onChange={(v) => setDraft({ ...draft, meds: v === "meds", testing: v === "testing" })} />
          </div>
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={() => { setShape(draft); setEditing(false); }} className="rounded-full bg-evergreen-700 px-5 py-2 text-[14px] font-medium text-white hover:bg-evergreen-800">
              Show what applies
            </button>
            <button type="button" onClick={() => setEditing(false)} className="rounded-full px-4 py-2 text-[14px] text-label-secondary hover:text-label-primary">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* The board (desktop) --------------------------------------------------------- */}
      <div ref={boardRef} className="mt-10 hidden scroll-mt-24 lg:block">
        <div className="grid grid-cols-4 gap-5">
          {atlas.stages.map((s, i) => (
            <div key={s.id} className={`relative rounded-[28px] p-4 ${TONE[s.id].zone}`}>
              {i < atlas.stages.length - 1 && <ChevronRight aria-hidden className="absolute -right-[18px] top-[46px] z-10 h-5 w-5 text-label-quaternary" />}
              <div className="px-2 pb-4 pt-2">
                <h2 data-heading="sans" className="text-[18px] font-semibold text-label-primary">
                  {s.title}
                </h2>
                <p className="mt-1 text-[13px] leading-snug text-label-secondary">{s.summary}</p>
              </div>
              <ul className="space-y-2">
                {s.areas.map((a) => (
                  <li key={a.id}>{tile(a, () => choose(a.id), a.id === area.id)}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <section ref={detailRef} aria-live="polite" aria-label={area.title} className="relative mt-6">
          <span aria-hidden className="absolute -top-[9px] h-[18px] w-[18px] rotate-45 rounded-[3px] border-l border-t border-separator bg-white transition-[left] duration-300" style={{ left: `calc(${((stageIndex + 0.5) / atlas.stages.length) * 100}% - 9px)` }} />
          <div key={area.id} className="hp-panel-in rounded-[30px] border border-separator bg-white p-8 shadow-elevated xl:p-10">
            <AreaDetail area={area} atlas={atlas} relevance={relevance} />
          </div>
        </section>
      </div>

      {/* A stage at a time (phone and tablet) -------------------------------------- */}
      <div className="mt-8 lg:hidden">
        <div role="tablist" aria-label="Stages" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {atlas.stages.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={mobileStage === s.id} onClick={() => setMobileStage(s.id)} className={`shrink-0 rounded-full px-4 py-2 text-[14px] font-medium transition-colors ${mobileStage === s.id ? "bg-evergreen-800 text-white" : "bg-white text-label-primary ring-1 ring-separator"}`}>
              {s.title}
            </button>
          ))}
        </div>
        {atlas.stages
          .filter((s) => s.id === mobileStage)
          .map((s) => (
            <div key={s.id} role="tabpanel" className={`hp-panel-in mt-3 rounded-[26px] p-3 ${TONE[s.id].zone}`}>
              <p className="px-2 pb-3 pt-1 text-[14px] text-label-secondary">{s.summary}</p>
              <ul className="space-y-2">
                {s.areas.map((a) => (
                  <li key={a.id}>{tile(a, () => { choose(a.id); setSheet(a.id); }, false)}</li>
                ))}
              </ul>
            </div>
          ))}
      </div>

      {sheet && (
        <div role="dialog" aria-modal="true" aria-label={allAreas.find((a) => a.id === sheet)?.title} className="fixed inset-0 z-[60] lg:hidden">
          <button type="button" aria-label="Close" onClick={() => setSheet(null)} className="hp-fade absolute inset-0 bg-ink/30" />
          <div className="hp-panel-in absolute inset-x-0 bottom-0 max-h-[90vh] overflow-y-auto rounded-t-[28px] bg-canvas px-5 pb-10 pt-3 shadow-floating">
            <div className="sticky top-0 -mx-5 flex justify-center bg-canvas pb-2 pt-1">
              <span className="h-1.5 w-10 rounded-full bg-fill-primary" />
            </div>
            <button type="button" onClick={() => setSheet(null)} aria-label="Close" className="absolute right-4 top-4 rounded-full p-2 text-label-secondary hover:bg-fill-quaternary">
              <X aria-hidden className="h-5 w-5" />
            </button>
            <AreaDetail area={allAreas.find((a) => a.id === sheet)!} atlas={atlas} relevance={relevance} />
          </div>
        </div>
      )}
    </div>
  );
}
