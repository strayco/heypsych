"use client";

/**
 * The technology landscape, one need at a time.
 *
 * Four domains, each showing only the two or three needs most practices
 * recognise, large and fully readable; the rest open on request inside
 * their domain. One need is always selected (records and notes, unless a
 * link names another), and opens in the detail beneath, connected to its
 * domain: what the work accomplishes, the two ways to get it (inside a
 * practice platform, or a specialist product), the products for each,
 * their published prices, what to check first, and where to go next.
 *
 * Links to /practice#<need> or /practice#<capability> select and reveal
 * that need. On phones and tablets the domains are a compact selector and
 * the detail follows in the page.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioLines,
  BarChart3,
  Calculator,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  FileText,
  Gauge,
  GraduationCap,
  HeartPulse,
  Lock,
  MessageSquare,
  Network,
  Pill,
  Receipt,
  Settings2,
  ShieldCheck,
  Signpost,
  Users,
  Video,
  Wallet,
} from "lucide-react";
import type { AreaIcon, StageIcon, StageId } from "@/domains/landscape/atlas";
import type { AtlasPageModel, DomainView, NeedView, ProductLink } from "@/domains/landscape/atlas-view";

type IconType = React.ComponentType<{ className?: string; "aria-hidden"?: boolean; strokeWidth?: number }>;

const NEED_ICON: Record<AreaIcon, IconType> = {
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

const DOMAIN_ICON: Record<StageIcon, IconType> = { people: Users, care: HeartPulse, card: Wallet, gear: Settings2 };

/** Each domain's ground, ink and icon well, from the brand families (all text pairs meet AA). */
const TONE: Record<StageId, { zone: string; ink: string; well: string; icon: string; chip: string }> = {
  access: { zone: "bg-botanical-50", ink: "text-botanical-800", well: "bg-botanical-100 text-botanical-800", icon: "text-botanical-700", chip: "bg-botanical-50 ring-botanical-100 hover:ring-botanical-300" },
  care: { zone: "bg-mist-50", ink: "text-mist-700", well: "bg-mist-100 text-mist-700", icon: "text-mist-600", chip: "bg-mist-50 ring-mist-100 hover:ring-mist-300" },
  paid: { zone: "bg-terracotta-50", ink: "text-terracotta-700", well: "bg-terracotta-100 text-terracotta-700", icon: "text-terracotta-600", chip: "bg-terracotta-50 ring-terracotta-100 hover:ring-terracotta-200" },
  run: { zone: "bg-teal-50", ink: "text-teal-800", well: "bg-teal-100 text-teal-800", icon: "text-teal-700", chip: "bg-teal-50 ring-teal-100 hover:ring-teal-300" },
};

/** Chips shown before "Show all". */
const CHIPS = 6;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// ---------------------------------------------------------------------------
// A need, as a tile

function NeedTile({ need, selected, onSelect }: { need: NeedView; selected: boolean; onSelect: () => void }) {
  const Icon = NEED_ICON[need.icon];
  const tone = TONE[need.domain];
  // Needs opened from "More" sit a little quieter than the ones a domain leads with.
  const lead = need.lead;
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-controls="need-detail"
      onClick={onSelect}
      className={`group flex w-full items-start text-left transition-[background-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none ${
        lead ? "gap-3.5 rounded-[18px] px-4 py-3.5" : "gap-3 rounded-[16px] px-3.5 py-2.5"
      } ${selected ? "bg-evergreen-800 shadow-elevated" : lead ? "bg-white shadow-subtle ring-1 ring-black/[0.05] hover:shadow-elevated" : "bg-white/70 ring-1 ring-black/[0.04] hover:bg-white hover:shadow-subtle"}`}
    >
      <span className={`mt-0.5 flex shrink-0 items-center justify-center ${lead ? "h-10 w-10 rounded-[12px]" : "h-8 w-8 rounded-[10px]"} ${selected ? "bg-white/[0.12] text-botanical-200" : tone.well}`}>
        <Icon aria-hidden className={lead ? "h-5 w-5" : "h-4 w-4"} />
      </span>
      <span className="min-w-0">
        <span className={`block ${lead ? "hp-subheading" : "text-[15.5px] font-semibold leading-snug text-label-primary"} ${selected ? "text-white" : ""}`}>{need.title}</span>
        <span className={`mt-0.5 block leading-snug ${lead ? "text-[14.5px]" : "text-[14px]"} ${selected ? "text-white/80" : "text-label-secondary"}`}>{need.summary}</span>
      </span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// A domain: its lead needs, and the rest on request

function DomainZone({
  domain,
  selected,
  open,
  last,
  onToggle,
  onSelect,
  className = "",
}: {
  domain: DomainView;
  selected: string;
  open: boolean;
  /** The last domain has no arrow on to the next. */
  last: boolean;
  onToggle: () => void;
  onSelect: (id: string) => void;
  className?: string;
}) {
  const tone = TONE[domain.id];
  const Icon = DOMAIN_ICON[domain.icon];
  const lead = domain.needs.filter((n) => n.lead);
  const more = domain.needs.filter((n) => !n.lead);
  const moreId = `more-${domain.id}`;
  return (
    <section aria-labelledby={`domain-${domain.id}`} className={`relative gap-3 rounded-[28px] p-3 sm:p-4 xl:row-span-3 xl:grid-rows-subgrid ${tone.zone} ${className}`}>
      {!last && <ChevronRight aria-hidden className="absolute -right-[17px] top-[34px] z-10 hidden h-5 w-5 text-label-quaternary xl:block" />}
      <header className="px-2 pb-1 pt-1 xl:pt-2">
        <Icon aria-hidden className={`hidden h-6 w-6 xl:block ${tone.icon}`} strokeWidth={1.75} />
        {/* On phones and tablets the selector above names the domain. */}
        <h2 id={`domain-${domain.id}`} className="hp-heading sr-only xl:not-sr-only xl:mt-3 xl:block">
          {domain.title}
        </h2>
        <p className="text-[14.5px] leading-snug text-label-secondary xl:mt-1">{domain.summary}</p>
      </header>
      <ul className="space-y-2.5" id={moreId}>
        {(open ? [...lead, ...more] : lead).map((n) => (
          <li key={n.id} className={n.lead ? "" : "hp-panel-in"}>
            <NeedTile need={n} selected={n.id === selected} onSelect={() => onSelect(n.id)} />
          </li>
        ))}
      </ul>
      <div className="self-end px-1">
        {more.length > 0 && (
          <button
            type="button"
            aria-expanded={open}
            aria-controls={moreId}
            onClick={onToggle}
            className="group flex min-h-[44px] w-full items-center gap-2 rounded-[14px] px-2 py-2 text-left text-[14.5px] leading-snug text-label-secondary transition-colors hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ChevronDown aria-hidden className={`h-4 w-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${tone.ink} ${open ? "rotate-180" : ""}`} />
            {open ? (
              <span className={`font-semibold ${tone.ink}`}>Show fewer</span>
            ) : (
              <span>
                <span className={`font-semibold ${tone.ink}`}>More</span>
                <span className="text-label-secondary">: {more.map((n) => n.title).join(", ")}</span>
              </span>
            )}
          </button>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// The detail of the selected need

function Chips({ products, chipClass, label }: { products: ProductLink[]; chipClass: string; label: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? products : products.slice(0, CHIPS);
  const hidden = products.length - shown.length;
  return (
    <ul aria-label={label} className="mt-3 flex flex-wrap gap-2">
      {shown.map((p) => (
        <li key={p.slug}>
          <Link
            href={p.href}
            prefetch={false}
            className={`inline-flex min-h-[44px] items-center rounded-full px-4 py-1.5 font-display text-[18px] font-semibold leading-tight tracking-[-0.01em] text-label-primary ring-1 transition-shadow hover:shadow-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${chipClass}`}
          >
            {p.name}
          </Link>
        </li>
      ))}
      {hidden > 0 && (
        <li>
          <button
            type="button"
            onClick={() => setAll(true)}
            className="inline-flex min-h-[44px] items-center rounded-full px-3 text-[14.5px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Show all {products.length}
          </button>
        </li>
      )}
    </ul>
  );
}

function Approach({ title, line, products, price, chipClass }: { title: string; line: string; products: ProductLink[]; price: string | null; chipClass: string }) {
  return (
    <div>
      <h3 className="hp-subheading">{title}</h3>
      <p className="mt-1 max-w-[38rem] text-[15px] leading-relaxed text-label-secondary">{line}</p>
      <Chips products={products} chipClass={chipClass} label={title} />
      {price && (
        <p className="mt-2.5 text-[14px] text-label-secondary">
          <span className="font-medium text-label-primary">Published prices</span> <span className="hp-figures">{price}</span>
          <span className="text-label-tertiary"> · lowest plan, one clinician</span>
        </p>
      )}
    </div>
  );
}

/** A quiet list of product links: partial products, routes. */
function QuietLinks({ products, label }: { products: ProductLink[]; label: string }) {
  return (
    <ul aria-label={label} className="mt-2 flex flex-wrap gap-1.5">
      {products.map((p) => (
        <li key={p.slug}>
          <Link
            href={p.href}
            prefetch={false}
            className="inline-flex min-h-[44px] items-center rounded-full bg-white px-3.5 text-[15px] font-medium text-label-primary ring-1 ring-separator transition-shadow hover:shadow-subtle hover:ring-separator-opaque focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {p.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function NeedDetail({ need, domain }: { need: NeedView; domain: DomainView }) {
  const Icon = NEED_ICON[need.icon];
  const tone = TONE[need.domain];
  const nothing = need.platforms.length === 0 && need.specialists.length === 0 && need.partly.length === 0;
  return (
    <div key={need.id} className="hp-panel-in grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-14">
      <div>
        <div className="flex items-center gap-3">
          <span className={`flex h-12 w-12 items-center justify-center rounded-[14px] ${tone.well}`}>
            <Icon aria-hidden className="h-6 w-6" />
          </span>
          <p className={`text-[14.5px] font-semibold ${tone.ink}`}>{domain.title}</p>
        </div>
        <h2 id="need-title" className="hp-title mt-4">
          {need.title}
        </h2>
        <p className="hp-lede mt-4 max-w-[34rem]">{need.accomplishes}</p>
        {need.parts.length > 1 && (
          <p className="mt-5 max-w-[34rem] text-[15px] leading-relaxed text-label-secondary">
            <span className="font-medium text-label-primary">The parts of this work: </span>
            {need.parts.map((p, i) => (i === 0 ? p : p.length > 1 && p[1] === p[1].toLowerCase() ? p[0].toLowerCase() + p.slice(1) : p)).join(", ")}.
          </p>
        )}
        {need.checks.length > 0 && (
          <div className="mt-8 max-w-[34rem] rounded-[20px] bg-ivory px-5 py-4">
            <h3 className="hp-subheading">Check first</h3>
            <ul className="mt-2 space-y-2">
              {need.checks.map((c) => (
                <li key={c} className="flex gap-2.5 text-[15px] leading-relaxed text-label-primary">
                  <span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-label-tertiary" />
                  {c}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="min-w-0 space-y-8">
        {need.platforms.length > 0 && (
          <Approach
            title="Included in platforms you may already use"
            line="Practice platforms run most of a practice in one system. If you use one of these, this work may already be covered."
            products={need.platforms}
            price={need.platformsPrice}
            chipClass="bg-botanical-50 ring-botanical-100 hover:ring-botanical-300"
          />
        )}
        {need.specialists.length > 0 && (
          <Approach
            title={need.platforms.length > 0 ? "Or a specialist product" : "Specialist products"}
            line="Built for this job, and usually used beside whatever runs the rest of the practice."
            products={need.specialists}
            price={need.specialistsPrice}
            chipClass={tone.chip}
          />
        )}
        {need.platforms.length > 0 && need.specialists.length === 0 && (
          <p className="text-[15px] leading-relaxed text-label-secondary">No specialist product in HeyPsych’s catalog does only this; it comes inside practice platforms.</p>
        )}
        {need.partly.length > 0 && (
          <div>
            <h3 className="hp-subheading">In part, or as a paid add-on</h3>
            <p className="mt-1 text-[15px] leading-relaxed text-label-secondary">Their records list a limited version, or one sold separately.</p>
            <QuietLinks products={need.partly} label="In part, or as a paid add-on" />
          </div>
        )}
        {nothing && need.routes.length === 0 && <p className="text-[15px] leading-relaxed text-label-secondary">No product in HeyPsych’s catalog lists this work yet.</p>}
        {need.routes.map((r) => (
          <div key={r.id} className="rounded-[20px] border border-separator px-5 py-4">
            <h3 className="hp-subheading">
              {nothing ? r.name : `Another way: ${r.name.toLowerCase()}`}
            </h3>
            <p className="mt-1 text-[15px] leading-relaxed text-label-secondary">{r.description}</p>
            {r.products.length > 0 && <QuietLinks products={r.products} label={r.name} />}
          </div>
        ))}

        <div className="flex flex-wrap items-center gap-3 border-t border-separator pt-6">
          {need.compareHref && (
            <Link
              href={need.compareHref}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-evergreen-700 px-5 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              Compare {need.compare.length === 2 ? "these two" : "these"} <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          )}
          {need.planHref && (
            <Link
              href={need.planHref}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-5 py-2.5 text-[15px] font-medium text-label-primary ring-1 ring-separator-opaque transition-colors hover:ring-label-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              Plan it in Practice Architect
            </Link>
          )}
          {!nothing && (
            <Link href={need.catalogHref} className="inline-flex min-h-[44px] items-center gap-1.5 px-1 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
              All software for {need.title.toLowerCase()}
            </Link>
          )}
        </div>
        {!nothing && (
          <p className="-mt-4 text-[13.5px] leading-relaxed text-label-tertiary">
            Listed by how much of this work each product’s record covers, then A–Z. No vendor pays to appear here.
          </p>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function AtlasExplorer({ model }: { model: AtlasPageModel }) {
  const needs = useMemo(() => model.domains.flatMap((d) => d.needs), [model]);
  const [selected, setSelected] = useState(model.defaultNeed);
  const [open, setOpen] = useState<Set<StageId>>(() => new Set());
  const [announce, setAnnounce] = useState("");
  const detailRef = useRef<HTMLElement>(null);

  const need = needs.find((n) => n.id === selected) ?? needs[0];
  const domain = model.domains.find((d) => d.id === need.domain) ?? model.domains[0];
  const domainIndex = model.domains.indexOf(domain);
  // A need behind "More" keeps its domain open while it is selected.
  const isOpen = (d: DomainView) => open.has(d.id) || (d.id === need.domain && !need.lead);

  const reveal = useCallback(() => {
    window.requestAnimationFrame(() => {
      const el = detailRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      // When the choice opened out of sight, bring the detail's top up to a third of the screen,
      // so the need it belongs to stays in view above it.
      if (top > window.innerHeight * 0.7 || top < 80) window.scrollTo({ top: window.scrollY + top - Math.max(96, window.innerHeight * 0.32), behavior: prefersReducedMotion() ? "auto" : "smooth" });
    });
  }, []);

  const select = useCallback(
    (id: string, opts: { hash?: boolean; scroll?: boolean } = {}) => {
      const next = needs.find((n) => n.id === id);
      if (!next) return;
      setSelected(id);
      setAnnounce(`Showing ${next.title}`);
      if (opts.hash !== false) {
        try {
          window.history.replaceState(null, "", `#${id}`);
        } catch {
          // Non-essential.
        }
      }
      if (opts.scroll !== false) reveal();
    },
    [needs, reveal]
  );

  // Links name a need: /practice#insurance, /practice#ai-documentation-scribe.
  useEffect(() => {
    const apply = () => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      const id = h ? model.hashes[h] : undefined;
      if (id) select(id, { hash: false });
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, [model.hashes, select]);

  const toggle = (id: StageId) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div>
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>

      {/* Phones and tablets: the domains as a compact selector. */}
      <div role="group" aria-label="Domains of the work" className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:hidden">
        {model.domains.map((d) => {
          const Icon = DOMAIN_ICON[d.icon];
          const on = d.id === domain.id;
          return (
            <button
              key={d.id}
              type="button"
              aria-pressed={on}
              onClick={() => {
                if (!on) select(d.needs[0].id, { scroll: false });
              }}
              className={`flex min-h-[56px] items-center gap-2.5 rounded-[16px] px-3.5 py-2.5 text-left text-[15px] font-semibold leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none ${
                on ? "bg-evergreen-800 text-white" : `${TONE[d.id].zone} text-label-primary ring-1 ring-black/[0.05]`
              }`}
            >
              <Icon aria-hidden className={`h-5 w-5 shrink-0 ${on ? "text-botanical-200" : TONE[d.id].icon}`} />
              {d.title}
            </button>
          );
        })}
      </div>

      {/* The board: every domain side by side on wide screens, the chosen one below that. */}
      <div className="mt-3 grid gap-4 xl:mt-0 xl:grid-cols-4 xl:grid-rows-[auto_auto_1fr] xl:gap-x-5 xl:gap-y-0">
        {model.domains.map((d, i) => (
          <DomainZone
            key={d.id}
            domain={d}
            selected={need.id}
            open={isOpen(d)}
            last={i === model.domains.length - 1}
            onToggle={() => toggle(d.id)}
            onSelect={(id) => select(id)}
            className={d.id === domain.id ? "grid" : "hidden xl:grid"}
          />
        ))}
      </div>

      <section ref={detailRef} id="need-detail" aria-labelledby="need-title" className="relative mt-5 scroll-mt-24 xl:mt-7">
        <span
          aria-hidden
          className="absolute -top-[10px] left-[44px] h-5 w-5 rotate-45 rounded-[4px] border-l border-t border-separator bg-white transition-[left] duration-300 motion-reduce:transition-none xl:left-[var(--pointer)]"
          style={{ ["--pointer" as string]: `calc(${((domainIndex + 0.5) / model.domains.length) * 100}% - 10px)` }}
        />
        <div className="rounded-[30px] border border-separator bg-white px-5 py-7 shadow-elevated sm:px-8 sm:py-9 xl:px-12 xl:py-11">
          <NeedDetail need={need} domain={domain} />
        </div>
      </section>
    </div>
  );
}
