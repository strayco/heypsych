"use client";

/**
 * The connected practice model: a thin ring, the practice's domains on it
 * as round buttons, and the practice's room at the centre.
 *
 * Every mark has one meaning. A filled node is the domain selected. While a
 * change is previewed, the domains it reaches are outlined in amber, and the
 * ring segment leading into each of them turns amber with one small dot (in
 * full when the domain before it is reached too); a legend says what the
 * amber means. Nothing is amber when nothing is previewed.
 *
 * The nodes are a labelled group of toggle buttons (`aria-pressed`); arrow
 * keys move between them and select. The ring, its segments and dots are
 * decorative: what they show is said in each node's name and in the panel.
 * Geometry comes from `layoutModel`, computed for the box the model has, so
 * connectors meet node edges exactly at every width.
 */

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { arcPath, layoutModel, pointAt, type ModelGeometry } from "./geometry";

type Icon = React.ComponentType<{ className?: string; strokeWidth?: number; style?: React.CSSProperties; "aria-hidden"?: boolean | "true" | "false" }>;

export interface ModelDomain {
  id: string;
  /** Degrees clockwise from twelve o'clock. */
  angle: number;
  label: string;
  icon: Icon;
  /** The domain's state in words, for its accessible name ("covered", "changes with insurance: …"). */
  state: string;
}

const RING = "#A9C3B1";
const AMBER_LINE = "#B9654A";
const AMBER_DOT = "#C98A3D";

export function PracticeModel({
  domains,
  selected,
  affected,
  legend,
  centre,
  centreLabel,
  maxHeight,
  fill = false,
  onSelect,
  label = "Practice domains",
}: {
  domains: ModelDomain[];
  selected: string | null;
  /** Domains a previewed change reaches; empty when nothing is previewed. */
  affected: string[];
  /** What the amber means, while a change is previewed. */
  legend: string | null;
  /** The room, drawn at the size the layout gives it. */
  centre: (size: number) => React.ReactNode;
  centreLabel: string | null;
  /** Phones and tablets: the most height the model may take. Ignored with `fill`. */
  maxHeight?: number;
  /** Desktop: take the height of the box it is in. */
  fill?: boolean;
  onSelect: (id: string | null) => void;
  label?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});

  // Measured before paint, and again whenever the box changes size.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => {
      const r = el.getBoundingClientRect();
      setSize((s) => (s && Math.abs(s.w - r.width) < 0.5 && Math.abs(s.h - r.height) < 0.5 ? s : { w: r.width, h: r.height }));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const g: ModelGeometry | null = useMemo(() => {
    if (!size || size.w < 200) return null;
    const compact = size.w < 600;
    const height = fill ? Math.max(480, size.h) : (maxHeight ?? size.w * 1.25);
    return layoutModel({
      width: size.w,
      maxHeight: height,
      items: domains.map((d) => ({ id: d.id, angle: d.angle, label: d.label })),
      compact,
      centreLabel,
      // Phones say what the amber means in the sheet, next to the change; a narrow column beside the
      // panel gives the legend a row of its own.
      legendWidth: compact ? (fill ? 250 : 0) : 300,
    });
    // Labels and angles decide the layout; icons and states do not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size?.w, fill ? size?.h : maxHeight, domains.map((d) => `${d.id}:${d.angle}:${d.label}`).join("|"), centreLabel]);

  const order = domains.map((d) => d.id);
  const focusable = selected && order.includes(selected) ? selected : order[0];
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const last = order.length - 1;
    const to = e.key === "ArrowRight" || e.key === "ArrowDown" ? (i === last ? 0 : i + 1) : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i === 0 ? last : i - 1) : e.key === "Home" ? 0 : e.key === "End" ? last : null;
    if (to === null) return;
    e.preventDefault();
    onSelect(order[to]);
    buttons.current[order[to]]?.focus();
  };

  const lit = new Set(affected);
  // Fill: the composition sits in the middle of the box it has.
  const top = g && fill && size ? Math.max(0, Math.floor((size.h - g.height) / 2)) : 0;

  return (
    <div ref={box} className={`relative w-full ${fill ? "h-full" : ""}`} style={fill ? undefined : { height: g?.height ?? Math.round((maxHeight ?? 400) * 0.92) }}>
      {g && (
        <div className="absolute inset-x-0" style={{ top, height: g.height }}>
          {/* The ring and what a preview reaches: decorative, the meaning is in the nodes' names and the panel. */}
          <svg aria-hidden="true" width={g.width} height={g.height} viewBox={`0 0 ${g.width} ${g.height}`} className="absolute inset-0 overflow-visible">
            {g.arcs.map((a) => (
              <path key={`${a.from}-${a.to}`} d={arcPath(g.cx, g.cy, g.r, a.start, a.end)} fill="none" stroke={RING} strokeWidth={g.stroke} strokeLinecap="round" />
            ))}
            {g.arcs
              .filter((a) => lit.has(a.to))
              .map((a) => {
                const start = lit.has(a.from) ? a.start : (a.start + a.end) / 2;
                const dot = pointAt(g.cx, g.cy, g.r, (start + a.end) / 2);
                return (
                  <g key={`lit-${a.from}-${a.to}-${affected.join(",")}`}>
                    <path d={arcPath(g.cx, g.cy, g.r, start, a.end)} pathLength={1} fill="none" stroke={AMBER_LINE} strokeWidth={g.stroke + 0.75} strokeLinecap="round" style={{ strokeDasharray: 1, animation: "mapDraw 420ms var(--hp-ease-default) both" }} />
                    <circle cx={dot.x} cy={dot.y} r={g.node > 80 ? 5.5 : 4.5} fill={AMBER_DOT} stroke="var(--color-canvas)" strokeWidth={2} className="hp-fade" />
                  </g>
                );
              })}
          </svg>

          {/* The room. */}
          <div
            className="absolute overflow-hidden rounded-full bg-paper shadow-[0_18px_40px_rgba(74,67,54,0.14),0_3px_10px_rgba(74,67,54,0.08)]"
            style={{ left: g.cx - g.room / 2 - g.rim, top: g.cy - g.room / 2 - g.rim, width: g.room + 2 * g.rim, height: g.room + 2 * g.rim, padding: g.rim }}
          >
            {centre(g.room)}
          </div>
          {g.centreLabel && centreLabel && (
            <p aria-hidden="true" className="absolute whitespace-nowrap text-center font-display leading-tight tracking-[-0.01em] text-label-primary" style={{ left: g.centreLabel.x, top: g.centreLabel.y, width: g.centreLabel.w, fontSize: g.centreLabelSize }}>
              {centreLabel}
            </p>
          )}

          {/* The domains. */}
          <div role="group" aria-label={label} className="pointer-events-none absolute inset-0">
            {domains.map((d, i) => {
              const n = g.nodes.find((x) => x.id === d.id);
              if (!n) return null;
              const on = selected === d.id;
              const reached = lit.has(d.id);
              const half = g.node / 2;
              const Icon = d.icon;
              return (
                <button
                  key={d.id}
                  ref={(el) => {
                    buttons.current[d.id] = el;
                  }}
                  type="button"
                  aria-pressed={on}
                  // The visible label first (label in name), then the domain's state.
                  aria-label={`${d.label}, ${d.state}`}
                  tabIndex={d.id === focusable ? 0 : -1}
                  onClick={() => onSelect(on ? null : d.id)}
                  onKeyDown={(e) => onKey(e, i)}
                  className="group pointer-events-auto absolute rounded-full focus-visible:outline-none"
                  style={{ left: n.x - half, top: n.y - half, width: g.node, height: g.node }}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-full w-full items-center justify-center rounded-full transition-[background-color,color,box-shadow,transform] duration-200 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-active:translate-y-0 group-focus-visible:ring-[3px] group-focus-visible:ring-evergreen-500/60 group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-canvas ${
                      on ? "bg-evergreen-800 text-white" : "bg-paper text-label-primary group-hover:bg-white"
                    }`}
                    style={{
                      boxShadow: [
                        reached ? `0 0 0 3px var(--color-canvas), 0 0 0 ${g.node > 80 ? 5 : 4.5}px ${AMBER_LINE}` : "",
                        on ? "0 14px 30px rgba(17,47,35,0.28), 0 3px 8px rgba(17,47,35,0.18)" : "0 12px 28px rgba(74,67,54,0.13), 0 2px 6px rgba(74,67,54,0.08), inset 0 0 0 1px rgba(92,78,52,0.07)",
                      ]
                        .filter(Boolean)
                        .join(", "),
                    }}
                  >
                    <Icon aria-hidden="true" strokeWidth={g.node > 80 ? 1.35 : 1.5} style={{ width: Math.round(g.node * 0.4), height: Math.round(g.node * 0.4) }} />
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute whitespace-nowrap text-center font-semibold leading-none tracking-[-0.01em] text-label-primary"
                    style={{ left: n.label.x - (n.x - half), top: n.label.y - (n.y - half), width: n.label.w, height: n.label.h, lineHeight: `${n.label.h}px`, fontSize: g.labelSize }}
                  >
                    {d.label}
                  </span>
                </button>
              );
            })}
          </div>

          {legend && (fill || g.width >= 600) && (
            <p className="hp-fade absolute flex items-center gap-2 whitespace-nowrap text-[14px] text-label-secondary" style={{ left: g.legend.x, top: g.legend.y, height: g.legend.h, ...(g.width < 600 ? { width: g.legend.w, justifyContent: "center" } : {}) }}>
              <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: AMBER_DOT }} />
              {legend}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
