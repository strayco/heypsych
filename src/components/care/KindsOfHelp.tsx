"use client";

/**
 * Who does what: the kinds of help as one explanation you can work with.
 *
 * Choose a kind of help and see it: who provides it, whether they can
 * diagnose or prescribe, what it usually looks like, how people pay, and the
 * one place on HeyPsych to go next. Or compare two, side by side, each in its
 * own colour. The facts are src/domains/patient-support/kinds-of-help.ts,
 * unchanged; nothing here ranks the kinds or orders them as steps.
 *
 * The list doubles as a small diagram: beside each kind, two marks answer the
 * questions people compare most (can they diagnose? can they prescribe?):
 * filled for yes, half for "depends on the license, state or team", open for
 * no. The meaning is always in words too (screen readers hear it in the row,
 * everyone reads it in the panel).
 *
 * One structure for every width: each row is a disclosure button followed
 * by its panel. On a phone the panel opens right under the row you tapped;
 * from a laptop up the same panel sits beside the list (CSS grid placement),
 * so nothing moves when the page becomes interactive. Every panel is in the
 * server HTML (hidden until chosen); without JavaScript they all show.
 *
 * The address keeps the view (#kind-therapy, #compare-therapy-psychiatry) with
 * replaceState, so a view can be shared and the back button still leaves the
 * page instead of stepping through choices. Escape steps back out.
 */

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  Building2,
  ClipboardPlus,
  Compass,
  MessageCircle,
  MessageSquare,
  MessagesSquare,
  Phone,
  Smartphone,
  Stethoscope,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { KINDS_OF_HELP, KINDS_OF_HELP_NOTE, type KindOfHelp, type KindOfHelpId, type Scope } from "@/domains/patient-support/kinds-of-help";
import type { UrgentLines } from "@/domains/patient-support/urgent-lines";

const ICON: Record<KindOfHelpId, LucideIcon> = {
  learning: BookOpen,
  "self-guided": Smartphone,
  "prescription-apps": ClipboardPlus,
  peer: Users,
  coaching: Compass,
  therapy: MessagesSquare,
  psychiatry: Stethoscope,
  specialized: Building2,
  crisis: Phone,
};

/** Short names, where two kinds share a line (the compare chooser, column heads on a phone). */
const SHORT: Record<KindOfHelpId, string> = {
  learning: "Learning resources",
  "self-guided": "Self-guided apps",
  "prescription-apps": "Prescription apps",
  peer: "Peer support",
  coaching: "Coaching",
  therapy: "Therapy",
  psychiatry: "Psychiatry",
  specialized: "Specialized programs",
  crisis: "Crisis lines",
};

/** Pairs people often confuse, offered as one-tap comparisons (an aid to reading, never a recommendation). */
const OFTEN_CONFUSED: [KindOfHelpId, KindOfHelpId][] = [
  ["therapy", "psychiatry"],
  ["peer", "coaching"],
  ["self-guided", "prescription-apps"],
];

/** Colour by position in a comparison, so any two kinds always read apart: the first evergreen, the second sky. */
const SIDE = {
  a: { node: "bg-evergreen-800 text-white", dot: "bg-evergreen-700", rule: "bg-evergreen-700", fill: "#1f5a43", ink: "text-evergreen-800" },
  b: { node: "bg-sky-700 text-white", dot: "bg-sky-600", rule: "bg-sky-600", fill: "#2f6a8f", ink: "text-sky-800" },
} as const;

function scopeWords(s: Scope): string {
  if (s.answer === "depends") return s.note;
  return s.note ?? (s.answer === "yes" ? "Yes" : "No");
}

function scopeShort(s: Scope): string {
  return s.answer === "depends" ? "it depends" : s.answer;
}

/** A filled, half or open circle: yes, depends, no. Drawn, not read; the words carry the meaning. */
function Mark({ scope, color = "#1f5a43" }: { scope: Scope; color?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4 shrink-0">
      {scope.answer === "yes" && <circle cx="8" cy="8" r="6.25" fill={color} />}
      {scope.answer === "depends" && (
        <>
          <circle cx="8" cy="8" r="6" fill="none" stroke={color} strokeWidth="1.5" />
          <path d="M8 2 A6 6 0 0 1 8 14 Z" fill={color} />
        </>
      )}
      {scope.answer === "no" && <circle cx="8" cy="8" r="6" fill="none" stroke="#b9b2a5" strokeWidth="1.5" />}
    </svg>
  );
}

const DIMENSIONS: { id: string; label: string; value: (k: KindOfHelp) => string; scope?: (k: KindOfHelp) => Scope }[] = [
  { id: "who", label: "Who provides it", value: (k) => k.who },
  { id: "diagnose", label: "Can they diagnose?", value: (k) => scopeWords(k.diagnose), scope: (k) => k.diagnose },
  { id: "prescribe", label: "Can they prescribe?", value: (k) => scopeWords(k.prescribe), scope: (k) => k.prescribe },
  { id: "format", label: "What it usually looks like", value: (k) => k.format },
  { id: "pay", label: "How people usually pay", value: (k) => k.pay },
];

function smsHref(number: string): string {
  return `sms:${number}`;
}

/** The crisis kind carries the lines themselves: help in one tap, right where it is explained. */
function CrisisActions({ lines }: { lines: UrgentLines }) {
  const { lifeline } = lines;
  const solid = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-terracotta-600 px-5 text-[15.5px] font-semibold text-white transition-colors hover:bg-terracotta-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-700 focus-visible:ring-offset-2";
  const outline = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-5 text-[15.5px] font-semibold text-terracotta-800 ring-1 ring-terracotta-200 transition-shadow hover:ring-terracotta-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-700";
  return (
    <div className="flex flex-wrap gap-2.5">
      <a href={`tel:${lifeline.call}`} className={solid} aria-label={`Call ${lifeline.call}, ${lifeline.name}`}>
        <Phone aria-hidden className="h-4 w-4" /> Call {lifeline.call}
      </a>
      {lifeline.text && (
        <a href={smsHref(lifeline.text)} className={outline} aria-label={`Text ${lifeline.text}, ${lifeline.name}`}>
          <MessageSquare aria-hidden className="h-4 w-4" /> Text {lifeline.text}
        </a>
      )}
      {lifeline.chatUrl && (
        <a href={lifeline.chatUrl} target="_blank" rel="noopener noreferrer" className={outline}>
          <MessageCircle aria-hidden className="h-4 w-4" /> Chat
          <span className="sr-only"> online with the {lifeline.name} (opens in a new tab)</span>
        </a>
      )}
    </div>
  );
}

function NextLink({ kind, tone = "primary" }: { kind: KindOfHelp; tone?: "primary" | "quiet" }) {
  if (kind.id === "crisis") {
    return (
      <Link href={kind.href} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-terracotta-800 underline decoration-terracotta-200 underline-offset-4 hover:decoration-terracotta-700">
        Every crisis line <ArrowRight aria-hidden className="h-4 w-4" />
      </Link>
    );
  }
  return tone === "primary" ? (
    <Link href={kind.href} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-evergreen-800 px-5 text-[15.5px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
      {kind.linkLabel} <ArrowRight aria-hidden className="h-4 w-4" />
    </Link>
  ) : (
    <Link href={kind.href} className="inline-block py-2.5 text-[15px] font-semibold leading-snug text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
      {kind.linkLabel}
      <ArrowRight aria-hidden className="ml-1 inline h-4 w-4 align-[-3px]" />
    </Link>
  );
}

function Node({ id, state, size = "md" }: { id: KindOfHelpId; state: "a" | "b" | "idle"; size?: "md" | "lg" }) {
  const Icon = ICON[id];
  const dims = size === "lg" ? "h-12 w-12" : "h-10 w-10";
  const look =
    state === "a"
      ? SIDE.a.node
      : state === "b"
        ? "bg-white text-sky-700 ring-2 ring-sky-600"
        : id === "crisis"
          ? "bg-terracotta-50 text-terracotta-700 ring-1 ring-terracotta-100"
          : "bg-ivory text-evergreen-800 ring-1 ring-black/[0.06] shadow-[0_2px_6px_rgba(74,67,54,0.08)]";
  return (
    <span aria-hidden className={`flex ${dims} shrink-0 items-center justify-center rounded-full transition-colors duration-200 motion-reduce:transition-none ${look}`}>
      <Icon className={size === "lg" ? "h-[22px] w-[22px]" : "h-[19px] w-[19px]"} strokeWidth={1.6} />
    </span>
  );
}

export function KindsOfHelp({ kinds = KINDS_OF_HELP, lines }: { kinds?: KindOfHelp[]; lines: UrgentLines }) {
  const [open, setOpen] = useState<KindOfHelpId | null>(null);
  const [other, setOther] = useState<KindOfHelpId | null>(null);
  const [picking, setPicking] = useState(false);
  const [enhanced, setEnhanced] = useState(false);
  const [said, setSaid] = useState("");
  const rows = useRef<Record<string, HTMLButtonElement | null>>({});
  const byId = useCallback((id: KindOfHelpId | null) => kinds.find((k) => k.id === id) ?? null, [kinds]);

  // The address keeps the view; replaceState so back leaves the page rather than undoing choices.
  const remember = useCallback((a: KindOfHelpId | null, b: KindOfHelpId | null) => {
    const hash = a && b ? `#compare-${a}-${b}` : a ? `#kind-${a}` : "#who-does-what";
    if (window.location.hash !== hash) history.replaceState(null, "", hash);
  }, []);

  useEffect(() => {
    setEnhanced(true);
    const ids = kinds.map((k) => k.id);
    const fromHash = () => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      if (h.startsWith("kind-") && ids.includes(h.slice(5) as KindOfHelpId)) {
        setOpen(h.slice(5) as KindOfHelpId);
        setOther(null);
        return true;
      }
      if (h.startsWith("compare-")) {
        const rest = h.slice(8);
        const a = ids.find((id) => rest.startsWith(`${id}-`) && ids.includes(rest.slice(id.length + 1) as KindOfHelpId));
        if (a) {
          setOpen(a);
          setOther(rest.slice(a.length + 1) as KindOfHelpId);
          return true;
        }
      }
      return false;
    };
    if (fromHash()) {
      requestAnimationFrame(() => document.getElementById("who-does-what")?.scrollIntoView({ block: "start" }));
    }
    const onHash = () => fromHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [kinds]);

  const choose = (id: KindOfHelpId) => {
    if (picking && open && id !== open) {
      setOther(id);
      setPicking(false);
      remember(open, id);
      setSaid(`Comparing ${byId(open)?.name} with ${byId(id)?.name}.`);
      return;
    }
    const next = open === id ? null : id;
    setOpen(next);
    setOther(null);
    setPicking(false);
    remember(next, null);
    setSaid(next ? `${byId(next)?.name}, shown.` : "");
  };

  const compareWith = (x: KindOfHelpId, y: KindOfHelpId, scroll = false) => {
    setOpen(x);
    setOther(y);
    setPicking(false);
    remember(x, y);
    setSaid(`Comparing ${byId(x)?.name} with ${byId(y)?.name}.`);
    if (scroll) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      requestAnimationFrame(() => rows.current[x]?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" }));
    }
  };

  const stopComparing = () => {
    setOther(null);
    setPicking(false);
    remember(open, null);
    if (open) rows.current[open]?.focus();
  };

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = kinds.length;
    const to = e.key === "ArrowDown" ? (i + 1) % n : e.key === "ArrowUp" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to >= 0) {
      e.preventDefault();
      rows.current[kinds[to].id]?.focus();
    }
  };

  // Escape steps back: out of choosing, then out of comparing, then closes the kind.
  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (picking) setPicking(false);
      else if (other) stopComparing();
      else {
        const id = open;
        setOpen(null);
        remember(null, null);
        rows.current[id]?.focus();
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, other, picking]);

  const a = byId(open);
  const b = byId(other);
  // From a laptop up, the open panel spans every row of the list beside it, plus a last flexible row,
  // so a tall panel never stretches the rows.
  const span = kinds.length + 2;

  const panelShell = "kinds-panel min-w-0 lg:col-start-2 lg:row-start-1 lg:[grid-row-end:span_var(--span)] lg:self-start";

  return (
    <div>
      <noscript dangerouslySetInnerHTML={{ __html: "<style>.kinds-panel[hidden]{display:block!important}.kinds-grid{display:block!important}.kinds-overview{display:none!important}</style>" }} />
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
      <div
        className="kinds-grid grid lg:grid-cols-[minmax(0,0.42fr)_minmax(0,0.58fr)] lg:gap-x-12 lg:[grid-template-rows:repeat(var(--rows),auto)_1fr]"
        style={{ ["--rows" as string]: String(kinds.length + 1), ["--span" as string]: String(span) }}
      >
        {/* The two questions people compare most, as the list's column heads. */}
        <div className="flex items-end justify-between gap-4 border-b border-separator pb-2.5 lg:col-start-1" aria-hidden>
          <span className="text-[13px] font-medium text-label-tertiary">{picking ? "Choose a second kind to compare" : "Kind of help"}</span>
          <span className="flex shrink-0 gap-3 text-[12px] font-medium text-label-tertiary">
            <span className="w-[60px] text-center">Diagnose</span>
            <span className="w-[60px] text-center">Prescribe</span>
          </span>
        </div>

        {kinds.map((k, i) => {
          const isA = open === k.id;
          const isB = other === k.id;
          return (
            <Fragment key={k.id}>
              <button
                ref={(el) => {
                  rows.current[k.id] = el;
                }}
                type="button"
                id={`kind-row-${k.id}`}
                aria-expanded={isA}
                aria-controls={`kind-panel-${k.id}`}
                onClick={() => choose(k.id)}
                onKeyDown={(e) => onKey(e, i)}
                className={`group relative flex min-h-[60px] w-full items-center justify-between gap-3 border-b border-separator py-2.5 pl-1 pr-0 text-left transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent motion-reduce:transition-none lg:col-start-1 ${
                  isA ? "bg-white" : isB ? "bg-sky-50/70" : picking && open ? "hover:bg-sky-50/60" : "hover:bg-white/70"
                }`}
              >
                {isA && <span aria-hidden className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-evergreen-700" />}
                {isB && <span aria-hidden className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-sky-600" />}
                <span className="flex min-w-0 items-center gap-3 pl-2.5">
                  <Node id={k.id} state={isA ? "a" : isB ? "b" : "idle"} />
                  <span className={`min-w-0 text-[16px] font-semibold leading-snug ${k.id === "crisis" ? "text-terracotta-800" : "text-label-primary"}`}>{k.name}</span>
                  <span className="sr-only">
                    . Can diagnose: {scopeShort(k.diagnose)}. Can prescribe: {scopeShort(k.prescribe)}.
                  </span>
                </span>
                <span className="flex shrink-0 gap-3 pr-1">
                  <span className="flex w-[60px] justify-center">
                    <Mark scope={k.diagnose} color={isB ? SIDE.b.fill : SIDE.a.fill} />
                  </span>
                  <span className="flex w-[60px] justify-center">
                    <Mark scope={k.prescribe} color={isB ? SIDE.b.fill : SIDE.a.fill} />
                  </span>
                </span>
              </button>

              <section
                id={`kind-panel-${k.id}`}
                aria-labelledby={`kind-title-${k.id}`}
                hidden={!isA}
                className={`${panelShell} ${enhanced ? "hp-panel-in" : ""}`}
              >
                <div className="my-3 rounded-[24px] bg-white p-5 ring-1 ring-separator sm:p-7 lg:my-0">
                  {isA && b ? (
                    <Comparison a={k} b={b} onStop={stopComparing} />
                  ) : (
                    <>
                      <div className="flex items-start gap-4">
                        <Node id={k.id} state={k.id === "crisis" ? "idle" : "a"} size="lg" />
                        <div className="min-w-0">
                          <h3 id={`kind-title-${k.id}`} className="hp-heading text-[26px] sm:text-[30px]">
                            {k.name}
                          </h3>
                          <p className="mt-2 text-[16.5px] leading-relaxed text-label-primary">{k.what}</p>
                        </div>
                      </div>
                      {k.id === "crisis" && (
                        <div className="mt-5">
                          <CrisisActions lines={lines} />
                        </div>
                      )}
                      <dl className="mt-5 divide-y divide-separator border-t border-separator">
                        {DIMENSIONS.map((d) => (
                          <div key={d.id} className="grid gap-1 py-3 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-5">
                            <dt className="text-[14px] font-medium text-label-tertiary sm:pt-px">{d.label}</dt>
                            <dd className="flex items-start gap-2 text-[15.5px] leading-relaxed text-label-primary">
                              {d.scope && (
                                <span className="mt-[5px]">
                                  <Mark scope={d.scope(k)} />
                                </span>
                              )}
                              <span>{d.value(k)}</span>
                            </dd>
                          </div>
                        ))}
                      </dl>
                      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                        <NextLink kind={k} />
                        {isA && (
                          <button
                            type="button"
                            onClick={() => setPicking((p) => !p)}
                            aria-expanded={picking}
                            aria-controls={`kind-chooser-${k.id}`}
                            className="inline-flex min-h-11 items-center gap-2 rounded-full px-1 text-[15px] font-semibold text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                          >
                            <ArrowLeftRight aria-hidden className="h-4 w-4" /> Compare with another
                          </button>
                        )}
                      </div>
                      {isA && picking && (
                        <div id={`kind-chooser-${k.id}`} className="mt-4 border-t border-separator pt-4">
                          <p className="text-[14px] text-label-secondary">Compare {k.name.toLowerCase()} with:</p>
                          <ul className="mt-2.5 flex flex-wrap gap-2">
                            {kinds
                              .filter((o) => o.id !== k.id)
                              .map((o) => (
                                <li key={o.id}>
                                  <button
                                    type="button"
                                    onClick={() => choose(o.id)}
                                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-canvas px-4 text-[14.5px] font-medium text-label-primary ring-1 ring-separator transition-colors hover:bg-sky-50 hover:ring-sky-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                                  >
                                    {SHORT[o.id]}
                                  </button>
                                </li>
                              ))}
                          </ul>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </section>
            </Fragment>
          );
        })}

        {/* From a laptop up, before anything is chosen: how to read the marks, and the comparisons people ask for. */}
        <aside className={`kinds-overview ${a ? "hidden" : "hidden lg:block"} lg:col-start-2 lg:row-start-1 lg:[grid-row-end:span_var(--span)] lg:self-start`}>
          <div className="rounded-[24px] bg-ivory/70 p-7 ring-1 ring-separator">
            <p className="hp-heading text-[26px]">Choose a kind of help to see what it involves.</p>
            <p className="mt-3 max-w-[34rem] text-[16px] leading-relaxed text-label-secondary">Who provides it, whether they can diagnose or prescribe, what it looks like, how people pay, and where to go next on HeyPsych.</p>
            <Legend className="mt-6" />
            <div className="mt-8 border-t border-separator pt-6">
              <p className="text-[14px] font-medium text-label-secondary">Often confused</p>
              <Shortcuts byId={byId} onPick={(x, y) => compareWith(x, y)} className="mt-3" />
            </div>
          </div>
        </aside>
      </div>

      {/* On a phone and tablet the legend and the comparisons people ask for sit under the list. */}
      <div className="mt-5 lg:hidden">
        <Legend />
        <p className="mt-5 text-[14px] font-medium text-label-secondary">Often confused</p>
        <Shortcuts byId={byId} onPick={(x, y) => compareWith(x, y, true)} className="mt-2.5" />
      </div>
      <p className="mt-4 max-w-[62rem] text-[13px] leading-relaxed text-label-tertiary">{KINDS_OF_HELP_NOTE}</p>
    </div>
  );
}

function Legend({ className = "" }: { className?: string }) {
  const item = "inline-flex items-center gap-1.5";
  return (
    <p className={`flex flex-wrap gap-x-4 gap-y-1.5 text-[13.5px] text-label-secondary ${className}`}>
      <span className={item}>
        <Mark scope={{ answer: "yes" }} /> Yes
      </span>
      <span className={item}>
        <Mark scope={{ answer: "depends", note: "" }} /> Depends on license, state or team
      </span>
      <span className={item}>
        <Mark scope={{ answer: "no" }} /> No
      </span>
    </p>
  );
}

function Shortcuts({ byId, onPick, className = "" }: { byId: (id: KindOfHelpId | null) => KindOfHelp | null; onPick: (a: KindOfHelpId, b: KindOfHelpId) => void; className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {OFTEN_CONFUSED.filter(([x, y]) => byId(x) && byId(y)).map(([x, y]) => (
        <li key={`${x}-${y}`}>
          <button
            type="button"
            onClick={() => onPick(x, y)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-[14.5px] font-medium text-label-primary ring-1 ring-separator-opaque transition-shadow hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span aria-hidden className="h-2 w-2 rounded-full bg-evergreen-700" />
            {SHORT[x]}
            <span className="text-label-tertiary">and</span>
            <span aria-hidden className="h-2 w-2 rounded-full bg-sky-600" />
            {SHORT[y].toLowerCase()}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Two kinds, dimension by dimension: the question above, both answers side by side; a shared answer said once. */
function Comparison({ a, b, onStop }: { a: KindOfHelp; b: KindOfHelp; onStop: () => void }) {
  const rows: { id: string; label: string; va: string; vb: string; sa?: Scope; sb?: Scope }[] = [
    { id: "what", label: "What it is", va: a.what, vb: b.what },
    ...DIMENSIONS.map((d) => ({ id: d.id, label: d.label, va: d.value(a), vb: d.value(b), sa: d.scope?.(a), sb: d.scope?.(b) })),
  ];
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <h3 id={`kind-title-${a.id}`} className="hp-heading text-[24px] sm:text-[28px]">
          {SHORT[a.id]} and {SHORT[b.id].toLowerCase()}, side by side
        </h3>
        <button
          type="button"
          onClick={onStop}
          aria-label="Stop comparing"
          className="-mr-2 -mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-label-secondary hover:bg-fill-quaternary hover:text-label-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <X aria-hidden className="h-5 w-5" />
        </button>
      </div>

      {/* Column heads, each kind in its colour. */}
      <div aria-hidden className="mt-5 grid grid-cols-2 gap-3 sm:gap-5">
        {[
          { k: a, side: SIDE.a, state: "a" as const },
          { k: b, side: SIDE.b, state: "b" as const },
        ].map(({ k, side, state }) => (
          <div key={k.id} className="min-w-0">
            <span className={`block h-[3px] rounded-full ${side.rule}`} />
            <span className="mt-3 flex items-center gap-2.5">
              <Node id={k.id} state={state} />
              <span className={`min-w-0 text-[15px] font-semibold leading-tight ${side.ink}`}>{SHORT[k.id]}</span>
            </span>
          </div>
        ))}
      </div>

      <dl className="mt-4 divide-y divide-separator border-t border-separator">
        {rows.map((r) => {
          const same = r.va === r.vb;
          return (
            <div key={r.id} className="py-3.5">
              <dt className="text-[13.5px] font-medium text-label-tertiary">{r.label}</dt>
              {same ? (
                <dd className="mt-1.5 flex items-start gap-2 text-[15px] leading-relaxed text-label-primary">
                  {r.sa && (
                    <span className="mt-[4px]">
                      <Mark scope={r.sa} />
                    </span>
                  )}
                  <span>
                    <span className="font-medium">Both: </span>
                    {r.va}
                  </span>
                </dd>
              ) : (
                <div className="mt-1.5 grid grid-cols-2 gap-3 sm:gap-5">
                  {[
                    { v: r.va, s: r.sa, k: a, fill: SIDE.a.fill },
                    { v: r.vb, s: r.sb, k: b, fill: SIDE.b.fill },
                  ].map((c) => (
                    <dd key={c.k.id} className="flex min-w-0 items-start gap-2 text-[15px] leading-relaxed text-label-primary">
                      {c.s && (
                        <span className="mt-[4px]">
                          <Mark scope={c.s} color={c.fill} />
                        </span>
                      )}
                      <span className="min-w-0">
                        <span className="sr-only">{c.k.name}: </span>
                        {c.v}
                      </span>
                    </dd>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </dl>
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-separator pt-3 sm:gap-5">
        <NextLink kind={a} tone="quiet" />
        <NextLink kind={b} tone="quiet" />
      </div>
    </div>
  );
}
