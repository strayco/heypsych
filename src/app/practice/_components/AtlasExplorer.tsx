"use client";

/**
 * The technology landscape, one area of work at a time.
 *
 * The four domains a client passes through (access and intake, care,
 * payments, operations) are a compact path of circular nodes. The chosen
 * domain lists its workflows as a second, vertical path; the two or three
 * most practices recognise lead, the rest open on request. One workflow is
 * always selected (records and notes, unless a link names another) and opens
 * in the one contextual panel: what the work accomplishes, what a practice
 * may already have, the specialist products and their published prices from
 * the cost engine, the other ways to get it done, what to check first, and
 * where to go next (Practice Architect, an on-request comparison, the
 * catalog). Nothing else competes with it.
 *
 * Links to /practice#<need> or /practice#<capability> select and reveal
 * that workflow. The same component serves phones: the path stays a row of
 * four nodes, the workflows follow, then the panel.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  AudioLines,
  BarChart3,
  Calculator,
  CalendarDays,
  ClipboardList,
  CreditCard,
  DoorOpen,
  FileText,
  Gauge,
  GraduationCap,
  Heart,
  Layers,
  Lock,
  MessageSquare,
  Network,
  Pill,
  Plus,
  Receipt,
  ShieldCheck,
  Signpost,
  Users,
  Video,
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

/** The same marks Practice Architect gives its domains: a door, a heart, a card, layers. */
const DOMAIN_ICON: Record<StageIcon, IconType> = { people: DoorOpen, care: Heart, card: CreditCard, gear: Layers };

/** Specialists named before "All software for…" takes over. */
const SHOWN = 4;
/** Partial products named before "and others". */
const PARTLY_SHOWN = 4;

/** An ivory node with a soft, calibrated shadow; deep evergreen when chosen. */
const NODE = {
  // No position here: nodes on a path are \`relative\` (so they sit above its line), route nodes are \`absolute\`.
  base: "flex shrink-0 items-center justify-center rounded-full transition-[background-color,box-shadow,transform] duration-200 motion-reduce:transition-none",
  idle: "bg-[#FDFBF7] text-evergreen-800 shadow-[0_6px_16px_rgba(74,67,54,0.10),0_1px_2px_rgba(74,67,54,0.08)] ring-1 ring-black/[0.05]",
  hover: "group-hover:shadow-[0_10px_24px_rgba(74,67,54,0.14),0_1px_2px_rgba(74,67,54,0.08)] group-hover:-translate-y-px motion-reduce:group-hover:translate-y-0",
  on: "bg-evergreen-800 text-white shadow-[0_10px_24px_rgba(23,67,47,0.26)] ring-1 ring-evergreen-900/40",
} as const;

const BUTTON = {
  primary:
    "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-evergreen-800 px-6 py-3 text-[15.5px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2",
  secondary:
    "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-[15.5px] font-medium text-label-primary ring-1 ring-separator-opaque transition-colors hover:ring-label-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2",
  quiet:
    "inline-flex min-h-[44px] items-center gap-1.5 px-1 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 transition-colors hover:decoration-evergreen-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
} as const;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// ---------------------------------------------------------------------------
// The domains, as a path

function DomainPath({ domains, selected, onSelect }: { domains: DomainView[]; selected: StageId; onSelect: (d: DomainView) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (event: React.KeyboardEvent, i: number) => {
    const last = domains.length - 1;
    const next = event.key === "ArrowRight" || event.key === "ArrowDown" ? (i === last ? 0 : i + 1) : event.key === "ArrowLeft" || event.key === "ArrowUp" ? (i === 0 ? last : i - 1) : event.key === "Home" ? 0 : event.key === "End" ? last : -1;
    if (next < 0) return;
    event.preventDefault();
    refs.current[next]?.focus();
    onSelect(domains[next]);
  };
  return (
    <div role="group" aria-label="Domains of the work" className="relative grid grid-cols-4">
      {/* The client's path through a practice: one fine line from the first node to the last. Decorative. */}
      <span aria-hidden className="absolute left-[12.5%] right-[12.5%] top-[26px] h-px bg-evergreen-200 sm:top-[32px]" />
      {domains.map((d, i) => {
        const Icon = DOMAIN_ICON[d.icon];
        const on = d.id === selected;
        return (
          <button
            key={d.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(d)}
            onKeyDown={(e) => move(e, i)}
            className="group relative flex min-w-0 flex-col items-center gap-2.5 rounded-[18px] px-1 pb-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 focus-visible:ring-offset-canvas sm:gap-3"
          >
            <span className={`${NODE.base} relative h-[52px] w-[52px] sm:h-16 sm:w-16 ${on ? NODE.on : `${NODE.idle} ${NODE.hover}`}`}>
              <Icon aria-hidden className="h-[22px] w-[22px] sm:h-[26px] sm:w-[26px]" strokeWidth={1.5} />
            </span>
            <span className={`max-w-[11rem] text-[13.5px] font-semibold leading-[1.25] tracking-[-0.005em] sm:text-[16px] ${on ? "text-evergreen-900" : "text-label-primary"}`}>{d.title}</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// The chosen domain's workflows, as a second path

function WorkflowNode({ need, selected, onSelect }: { need: NeedView; selected: boolean; onSelect: () => void }) {
  const Icon = NEED_ICON[need.icon];
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-controls="need-detail"
      onClick={onSelect}
      className={`group relative flex w-full items-center gap-4 rounded-[20px] px-2.5 py-2.5 text-left transition-[background-color,box-shadow] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none ${
        selected ? "bg-white shadow-[0_8px_24px_rgba(74,67,54,0.08)] ring-1 ring-separator" : "hover:bg-white/70"
      }`}
    >
      <span className={`${NODE.base} relative h-12 w-12 ${selected ? NODE.on : `${NODE.idle} ${NODE.hover}`}`}>
        <Icon aria-hidden className="h-5 w-5" strokeWidth={1.6} />
      </span>
      <span className="min-w-0">
        <span className={`block text-[17px] font-semibold leading-snug ${selected ? "text-evergreen-900" : "text-label-primary"}`}>{need.title}</span>
        <span className="mt-0.5 block text-[14.5px] leading-snug text-label-secondary">{need.summary}</span>
      </span>
    </button>
  );
}

function Workflows({
  domain,
  selected,
  open,
  onToggle,
  onSelect,
}: {
  domain: DomainView;
  selected: string;
  open: boolean;
  onToggle: () => void;
  onSelect: (id: string) => void;
}) {
  const lead = domain.needs.filter((n) => n.lead);
  const more = domain.needs.filter((n) => !n.lead);
  const listId = `workflows-${domain.id}`;
  return (
    <section aria-labelledby={`domain-${domain.id}`} className="min-w-0">
      {/* The path above names the domain; this heading is for screen readers and the document outline. */}
      <h2 id={`domain-${domain.id}`} className="sr-only">
        {domain.title}
      </h2>
      <ul id={listId} className="relative space-y-1.5">
        {/* One fine line through the workflow nodes. Decorative. */}
        <span aria-hidden className="absolute bottom-8 left-[34px] top-8 w-px bg-evergreen-200" />
        {(open ? [...lead, ...more] : lead).map((n) => (
          <li key={n.id} className={n.lead ? "relative" : "hp-panel-in relative"}>
            <WorkflowNode need={n} selected={n.id === selected} onSelect={() => onSelect(n.id)} />
          </li>
        ))}
        {more.length > 0 && (
          <li className="relative">
            <button
              type="button"
              aria-expanded={open}
              aria-controls={listId}
              onClick={onToggle}
              className="group flex min-h-[48px] w-full items-center gap-4 rounded-[20px] px-2.5 py-2 text-left transition-colors hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className={`${NODE.base} relative h-12 w-12 border border-dashed border-evergreen-300 bg-canvas text-evergreen-700`}>
                <Plus aria-hidden className={`h-[18px] w-[18px] transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-45" : ""}`} strokeWidth={1.75} />
              </span>
              <span className="min-w-0 text-[15px] leading-snug">
                {open ? (
                  <span className="font-semibold text-evergreen-800">Show fewer</span>
                ) : (
                  <>
                    <span className="block font-semibold text-evergreen-800">More</span>
                    <span className="block text-label-secondary">{more.map((n) => n.title).join(", ")}</span>
                  </>
                )}
              </span>
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------
// The selected workflow

/** A product and its engine price, as a line people can scan. */
function ProductRows({ products, label }: { products: ProductLink[]; label: string }) {
  return (
    <ul aria-label={label} className="mt-3 divide-y divide-[var(--color-separator)] border-y border-separator">
      {products.map((p) => (
        <li key={p.slug}>
          <Link
            href={p.href}
            prefetch={false}
            className="group flex min-h-[44px] items-baseline justify-between gap-4 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
          >
            <span className="text-[16px] font-semibold text-label-primary underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-separator-opaque">{p.name}</span>
            <span className={`hp-figures shrink-0 text-right text-[15px] ${/^\$/.test(p.price) || p.price === "Free" ? "font-medium text-label-primary" : "text-label-secondary"}`}>{p.price}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Product names in a sentence: "Jane App, SimplePractice and TheraNest", with "and others" past the first few. */
function NameList({ products, catalogHref }: { products: ProductLink[]; catalogHref: string }) {
  const shown = products.slice(0, PARTLY_SHOWN);
  const rest = products.length - shown.length;
  return (
    <>
      {shown.map((p, i) => (
        <span key={p.slug}>
          {i > 0 && (i === shown.length - 1 && rest === 0 ? " and " : ", ")}
          <Link href={p.href} prefetch={false} className="hp-link">
            {p.name}
          </Link>
        </span>
      ))}
      {rest > 0 && (
        <>
          {" "}
          and{" "}
          <Link href={catalogHref} prefetch={false} className="hp-link">
            others
          </Link>
        </>
      )}
    </>
  );
}

/**
 * One way to get the work done: a node on the panel's fine line, then what it
 * means for a practice. Routes sit side by side on wide screens and stack on
 * phones; the line runs through their nodes either way.
 */
function Route({ icon: Icon, title, children }: { icon: IconType; title: string; children: React.ReactNode }) {
  return (
    <div className="relative min-w-0 border-t border-evergreen-200 pt-7">
      <span aria-hidden className={`${NODE.base} ${NODE.idle} absolute -top-[19px] left-0 h-[38px] w-[38px]`}>
        <Icon aria-hidden className="h-[17px] w-[17px]" strokeWidth={1.6} />
      </span>
      <h3 className="hp-subheading">{title}</h3>
      <div className="mt-1.5 text-[15px] leading-relaxed text-label-secondary">{children}</div>
    </div>
  );
}

function NeedPanel({ need, domain }: { need: NeedView; domain: DomainView }) {
  const Icon = NEED_ICON[need.icon];
  const specialists = need.specialists.slice(0, SHOWN);
  // Products to list, compare and filter by: none for a baseline property, which nearly every record claims.
  const hasApproach = !need.baseline && (need.platforms.length > 0 || need.specialists.length > 0);
  // What a practice may already have is always one route; specialists and other ways add theirs.
  const routeCount = 1 + (need.specialists.length > 0 && !need.baseline ? 1 : 0) + need.routes.length;
  return (
    <div key={need.id} className="hp-panel-in">
      <div className="flex items-center gap-3.5">
        <span className={`${NODE.base} ${NODE.on} relative h-12 w-12`}>
          <Icon aria-hidden className="h-[22px] w-[22px]" strokeWidth={1.6} />
        </span>
        <p className="hp-eyebrow text-evergreen-800">{domain.title}</p>
      </div>
      <h2 id="need-title" className="hp-title mt-5">
        {need.title}
      </h2>
      <p className="hp-lede mt-3 max-w-[40rem]">{need.accomplishes}</p>

      <div className={`mt-10 grid gap-x-8 gap-y-10 ${routeCount >= 3 ? "md:grid-cols-2 xl:grid-cols-3" : routeCount === 2 ? "md:grid-cols-2" : ""}`}>
        {/* What a practice may already have: how far practice platforms reach into this work. */}
        <Route icon={need.baseline ? Lock : Layers} title={need.already.title}>
          <p>{need.already.text}</p>
          {need.platformsNamed.length > 0 && <ProductRows products={need.platformsNamed} label="Practice platforms that list it" />}
          {need.platformsNamed.length === 0 && need.platformsPrice && !need.baseline && (
            <p className="mt-3 text-label-primary">
              <span className="font-medium">Practice platforms</span> <span className="hp-figures">{need.platformsPrice}</span>
            </p>
          )}
          {need.platformsPartly.length > 0 && (
            <p className="mt-3 text-[14.5px]">
              Only in part, or as a paid add-on: <NameList products={need.platformsPartly} catalogHref={need.catalogHref} />.
            </p>
          )}
          {need.othersPartly.length > 0 && need.specialists.length === 0 && (
            <p className="mt-3 text-[14.5px]">
              In part: <NameList products={need.othersPartly} catalogHref={need.catalogHref} />.
            </p>
          )}
        </Route>

        {need.specialists.length > 0 && !need.baseline && (
          <Route icon={Icon} title={need.platforms.length > 0 ? "Or a specialist product" : "Specialist products"}>
            <p>{need.platforms.length > 0 ? "A separate product for this work, used alongside whatever runs the rest of the practice." : "Products whose main job this is."}</p>
            <ProductRows products={specialists} label={need.platforms.length > 0 ? "Or a specialist product" : "Specialist products"} />
            {need.specialists.length > SHOWN && need.specialistsPrice && (
              <p className="mt-3 text-label-primary">
                <span className="font-medium">All specialists</span> <span className="hp-figures">{need.specialistsPrice}</span>
              </p>
            )}
            {need.othersPartly.length > 0 && (
              <p className="mt-3 text-[14.5px]">
                Also in part: <NameList products={need.othersPartly} catalogHref={need.catalogHref} />.
              </p>
            )}
          </Route>
        )}

        {need.routes.map((r) => (
          <Route key={r.id} icon={Signpost} title={hasApproach && !need.baseline ? `Another way: ${r.name.toLowerCase()}` : r.name}>
            <p>{r.description}</p>
            {r.products.length > 0 && (
              <p className="mt-3 text-[14.5px]">
                <NameList products={r.products} catalogHref={r.href} />.
              </p>
            )}
          </Route>
        ))}
      </div>

      {need.checks.length > 0 && (
        <div className="mt-10 rounded-[16px] bg-ivory/70 px-5 py-4 sm:px-6">
          <h3 className="hp-subheading">Before you choose</h3>
          <ul className="mt-2 space-y-2">
            {need.checks.map((c) => (
              <li key={c} className="flex gap-3 text-[15px] leading-relaxed text-label-primary">
                <span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-caution-500" />
                {c}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(need.planHref || need.compareHref || hasApproach) && (
        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-separator pt-6">
          {need.planHref && (
            <Link href={need.planHref} className={BUTTON.primary}>
              See how it fits my practice <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          )}
          {need.compareHref && (
            <Link href={need.compareHref} className={need.planHref ? BUTTON.secondary : BUTTON.primary}>
              Compare {need.compare.length === 2 ? "these two" : "these"}
            </Link>
          )}
          {hasApproach && (
            <Link href={need.catalogHref} className={BUTTON.quiet}>
              All software for {need.title.toLowerCase()}
            </Link>
          )}
        </div>
      )}
      {need.categories.length > 0 && (
        <p className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[14.5px] leading-relaxed text-label-secondary">
          <span>In the catalog:</span>
          {need.categories.map((c) => (
            <Link key={c.slug} href={c.href} prefetch={false} className="hp-link">
              {c.label}
            </Link>
          ))}
        </p>
      )}
      {hasApproach && (
        <p className="mt-4 text-[13.5px] leading-relaxed text-label-tertiary">
          Listed by how much of this work each record covers, then A–Z. Prices are each product’s lowest published plan for one clinician, from HeyPsych’s cost engine. No vendor pays to appear here.{" "}
          <Link href="/about/review-methodology" className="underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
            How we review
          </Link>
        </p>
      )}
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
  // A workflow behind "More" keeps its domain open while it is selected.
  const isOpen = open.has(domain.id) || !need.lead;

  const reveal = useCallback(() => {
    window.requestAnimationFrame(() => {
      const el = detailRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      // On a phone the panel follows the list: when the choice opened it out of sight, bring its top into view.
      if (top > window.innerHeight * 0.75) window.scrollTo({ top: window.scrollY + top - 88, behavior: prefersReducedMotion() ? "auto" : "smooth" });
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

  // Links name a workflow: /practice#insurance, /practice#ai-documentation-scribe.
  useEffect(() => {
    const apply = () => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      const id = h ? model.hashes[h] : undefined;
      if (id) select(id, { hash: false, scroll: false });
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, [model.hashes, select]);

  const expand = () => setOpen((prev) => new Set(prev).add(domain.id));
  // "Show fewer" while a workflow behind More is selected returns to the domain's first workflow, so it never does nothing.
  const collapse = () => {
    setOpen((prev) => {
      const next = new Set(prev);
      next.delete(domain.id);
      return next;
    });
    if (!need.lead) select(domain.needs[0].id, { scroll: false });
  };

  return (
    <div>
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>

      <DomainPath
        domains={model.domains}
        selected={domain.id}
        onSelect={(d) => {
          if (d.id !== domain.id) select(d.needs[0].id, { scroll: false });
        }}
      />

      <div className="mt-8 grid items-start gap-6 sm:mt-10 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-24">
          <Workflows domain={domain} selected={need.id} open={isOpen} onToggle={() => (isOpen ? collapse() : expand())} onSelect={(id) => select(id)} />
        </div>
        <section
          ref={detailRef}
          id="need-detail"
          aria-labelledby="need-title"
          className="scroll-mt-24 rounded-2xl border border-separator bg-white px-5 py-7 shadow-[0_12px_32px_rgba(74,67,54,0.07)] sm:px-8 sm:py-9 xl:px-11 xl:py-10"
        >
          <NeedPanel need={need} domain={domain} />
        </section>
      </div>
    </div>
  );
}
