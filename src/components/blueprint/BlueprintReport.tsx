/**
 * Renders a BlueprintDocument: on screen and in print, from the same data.
 *
 * Server component. It presents what the composer computed and adds nothing:
 * no numbers, claims or wording of its own beyond structural labels.
 */

import Link from "next/link";
import type { Block, BlueprintDocument, Cell, Provenance, Tone } from "@/domains/blueprint/types";

const TONE_TEXT: Record<Tone, string> = {
  neutral: "text-label-primary",
  positive: "text-positive-700",
  caution: "text-caution-800",
  negative: "text-negative-700",
};

const CALLOUT: Record<Tone, string> = {
  neutral: "border-separator bg-surface-secondary",
  positive: "border-positive-border bg-positive-tint",
  caution: "border-caution-border bg-caution-tint",
  negative: "border-negative-border bg-negative-tint",
};

const PROVENANCE: Record<Provenance, { label: string; className: string }> = {
  yours: { label: "Yours", className: "bg-fill-quaternary text-label-secondary" },
  example: { label: "Example value", className: "bg-caution-tint text-caution-800" },
  catalog: { label: "Catalog", className: "bg-fill-quaternary text-label-secondary" },
  computed: { label: "Computed", className: "bg-fill-quaternary text-label-secondary" },
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

function CellView({ cell }: { cell: Cell }) {
  if (typeof cell === "string") return <>{cell}</>;
  const cls = `${cell.tone ? TONE_TEXT[cell.tone] : ""} ${cell.strong ? "font-semibold" : ""}`;
  if (cell.href) {
    const external = /^https?:\/\//.test(cell.href);
    return external ? (
      <a href={cell.href} className={`${cls} underline underline-offset-2`} rel="noopener noreferrer" target="_blank">
        {cell.text}
      </a>
    ) : (
      <Link href={cell.href} className={`${cls} underline underline-offset-2`}>
        {cell.text}
      </Link>
    );
  }
  return <span className={cls}>{cell.text}</span>;
}

function money(cents: number) {
  const v = Math.round(Math.abs(cents) / 100).toLocaleString("en-US");
  return `${cents < 0 ? "−" : ""}$${v}`;
}

function CashflowChart({ block }: { block: Extract<Block, { type: "cashflow" }> }) {
  const months = block.months;
  const W = 720;
  const H = 220;
  const pad = { l: 8, r: 8, t: 12, b: 26 };
  const values = months.flatMap((m) => [m.netCents, m.cumulativeCents - block.startupCents, 0]);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const y = (v: number) => pad.t + ((max - v) / span) * (H - pad.t - pad.b);
  const bw = (W - pad.l - pad.r) / months.length;
  const firstPositive = months.find((m) => m.netCents >= 0)?.month;
  const lowest = months.reduce((lo, m) => (m.cumulativeCents - block.startupCents < lo.v ? { v: m.cumulativeCents - block.startupCents, m: m.month } : lo), { v: 0, m: 0 });
  const line = months
    .map((m, i) => `${i === 0 ? "M" : "L"}${(pad.l + bw * i + bw / 2).toFixed(1)},${y(m.cumulativeCents - block.startupCents).toFixed(1)}`)
    .join(" ");
  const summary = `Monthly operating cash flow over ${months.length} months. ${
    firstPositive ? `Cash flow turns positive in month ${firstPositive}.` : "Cash flow stays negative throughout."
  } Including one-time startup costs, the running total is lowest at ${money(lowest.v)}${lowest.m ? ` in month ${lowest.m}` : ""} and ends at ${money(
    months[months.length - 1].cumulativeCents - block.startupCents
  )}.`;
  return (
    <figure className="break-inside-avoid">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="h-auto w-full">
        <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} className="stroke-separator-opaque" strokeWidth={1} />
        {months.map((m, i) => {
          const top = Math.min(y(m.netCents), y(0));
          const h = Math.max(1, Math.abs(y(m.netCents) - y(0)));
          return (
            <rect
              key={m.month}
              x={pad.l + bw * i + bw * 0.18}
              width={bw * 0.64}
              y={top}
              height={h}
              rx={2}
              className={m.netCents < 0 ? "fill-negative-400" : "fill-positive-400"}
            />
          );
        })}
        <path d={line} fill="none" className="stroke-label-primary" strokeWidth={2} />
        {months.map((m, i) =>
          m.month === 1 || m.month % 6 === 0 ? (
            <text key={m.month} x={pad.l + bw * i + bw / 2} y={H - 8} textAnchor="middle" className="fill-label-tertiary text-[11px]">
              {m.month}
            </text>
          ) : null
        )}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-label-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm bg-positive-400" /> Month with positive cash flow
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm bg-negative-400" /> Month with negative cash flow
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-0.5 w-4 bg-label-primary" /> Running total after one-time startup costs
        </span>
        <span>Months 1–{months.length}</span>
      </figcaption>
    </figure>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case "paragraph":
      return <p className="text-[15px] leading-relaxed text-label-secondary">{block.text}</p>;
    case "metrics":
      return (
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4">
          {block.items.map((m) => (
            <div key={m.label} className="break-inside-avoid rounded-xl border border-separator bg-surface p-4">
              <dt className="text-[13px] text-label-secondary">{m.label}</dt>
              <dd className={`mt-1 text-[22px] font-semibold tracking-tight ${m.tone ? TONE_TEXT[m.tone] : "text-label-primary"}`}>{m.value}</dd>
              {m.detail && <dd className="mt-0.5 text-[13px] text-label-secondary">{m.detail}</dd>}
            </div>
          ))}
        </dl>
      );
    case "facts":
      return (
        <dl className="divide-y divide-separator rounded-xl border border-separator bg-surface">
          {block.items.map((f, i) => (
            <div key={`${f.label}-${i}`} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[minmax(0,14rem)_1fr_auto] sm:items-baseline sm:gap-4">
              <dt className="text-[14px] text-label-secondary">{f.label}</dt>
              <dd className="text-[15px] text-label-primary">{f.value}</dd>
              {f.provenance && (
                <dd>
                  <span className={`inline-block rounded-full px-2 py-0.5 text-[12px] font-medium ${PROVENANCE[f.provenance].className}`}>
                    {PROVENANCE[f.provenance].label}
                  </span>
                </dd>
              )}
            </div>
          ))}
        </dl>
      );
    case "table":
      return (
        <div className="break-inside-avoid">
          {/* Focusable so keyboard users can scroll a wide table on a phone. */}
          <div
            className="overflow-x-auto rounded-xl border border-separator bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            tabIndex={0}
            role="region"
            aria-label={block.caption ?? `Table: ${block.columns.map((c) => c.label).filter(Boolean).join(", ")}`}
          >
            <table className="w-full min-w-[34rem] border-collapse text-left text-[14px]">
              {block.caption && <caption className="px-4 pt-3 text-left text-[14px] font-semibold text-label-primary">{block.caption}</caption>}
              <thead>
                <tr className="border-b border-separator">
                  {block.columns.map((c, i) => (
                    <th key={i} scope="col" className={`px-4 py-2.5 text-[12px] font-medium uppercase tracking-wide text-label-secondary ${c.align === "right" ? "text-right" : ""}`}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-separator">
                {block.rows.map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, c) => (
                      <td key={c} className={`px-4 py-2.5 align-top text-label-primary ${block.columns[c]?.align === "right" ? "text-right tabular-nums" : ""}`}>
                        <CellView cell={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {block.footer && (
                <tfoot>
                  <tr className="border-t-2 border-separator-opaque bg-surface-secondary">
                    {block.footer.map((cell, c) => (
                      <td key={c} className={`px-4 py-3 ${block.columns[c]?.align === "right" ? "text-right tabular-nums" : ""}`}>
                        <CellView cell={cell} />
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          {block.note && <p className="mt-2 text-[13px] leading-relaxed text-label-secondary">{block.note}</p>}
        </div>
      );
    case "list": {
      const ListTag = block.style === "numbered" ? "ol" : "ul";
      return (
        <ListTag className={`space-y-2 ${block.style === "numbered" ? "list-decimal pl-6" : block.style === "bullet" ? "list-disc pl-6" : ""}`}>
          {block.items.map((item, i) => (
            <li key={i} className={`text-[15px] leading-relaxed ${block.style === "check" ? "break-inside-avoid rounded-xl border border-separator bg-surface p-4" : ""}`}>
              <span className={`${item.tone ? TONE_TEXT[item.tone] : "text-label-primary"} ${block.style === "check" ? "font-semibold" : ""}`}>{item.text}</span>
              {item.detail && <span className={`text-label-secondary ${block.style === "check" ? "mt-1 block" : ""}`}>{block.style === "check" ? "" : " — "}{item.detail}</span>}
            </li>
          ))}
        </ListTag>
      );
    }
    case "callout":
      return (
        <div className={`break-inside-avoid rounded-xl border p-4 ${CALLOUT[block.tone]}`}>
          <p className={`text-[15px] font-semibold ${TONE_TEXT[block.tone]}`}>{block.title}</p>
          <p className="mt-1 text-[14px] leading-relaxed text-label-secondary">{block.text}</p>
        </div>
      );
    case "cashflow":
      return <CashflowChart block={block} />;
    case "sources":
      return (
        <ul className="space-y-1.5 text-[14px]">
          {block.items.map((s, i) => (
            <li key={i} className="text-label-secondary">
              {s.url ? (
                /^https?:\/\//.test(s.url) ? (
                  <a href={s.url} rel="noopener noreferrer" target="_blank" className="text-label-primary underline underline-offset-2">
                    {s.label}
                  </a>
                ) : (
                  <Link href={s.url} className="text-label-primary underline underline-offset-2">
                    {s.label}
                  </Link>
                )
              ) : (
                <span className="text-label-primary">{s.label}</span>
              )}
              {s.checked && <> · checked {s.checked}</>}
              {s.note && <> · {s.note}</>}
              {s.url && /^https?:\/\//.test(s.url) && <span className="hidden print:inline"> ({s.url})</span>}
            </li>
          ))}
        </ul>
      );
  }
}

export function BlueprintReport({ doc, actions, kicker, subtitle }: { doc: BlueprintDocument; actions?: React.ReactNode; kicker?: string; subtitle?: string }) {
  return (
    <article className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 print:max-w-none print:px-0 print:py-0" aria-labelledby="blueprint-title">
      {doc.sample && (
        <p role="note" className="mb-6 rounded-xl border border-caution-border bg-caution-tint px-4 py-3 text-[14px] text-caution-900">
          <strong>Sample report.</strong> Maple Street Counseling is a fictional practice and its financial assumptions are illustrative, not benchmarks. The tools, prices and rules are HeyPsych&apos;s real catalog.
        </p>
      )}
      <header className="border-b border-separator pb-6">
        <p className="text-[13px] font-medium uppercase tracking-wide text-label-secondary">{kicker ?? `HeyPsych ${doc.title}`}</p>
        <h1 id="blueprint-title" className="font-display mt-2 text-[34px] leading-[1.08] tracking-[-0.02em] text-label-primary sm:text-[44px]">
          {doc.practiceName}
        </h1>
        {subtitle && <p className="mt-2 text-[15px] text-label-secondary">{subtitle}</p>}
        <p className="mt-2 text-[14px] text-label-secondary">
          Generated {formatDate(doc.generatedAt)} · {doc.sample ? "Sample report" : `Report ${doc.id.slice(0, 8).toUpperCase()}`}
        </p>
        {actions && <div className="mt-4 flex flex-wrap gap-2 print:hidden">{actions}</div>}
        {doc.headline.length > 0 && (
          <dl className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4">
            {doc.headline.map((h) => (
              <div key={h.label} className="rounded-xl bg-surface p-4 shadow-card-1 print:border print:border-separator print:shadow-none">
                <dt className="text-[13px] text-label-secondary">{h.label}</dt>
                <dd className={`mt-1 text-[24px] font-semibold tracking-tight ${h.tone ? TONE_TEXT[h.tone] : "text-label-primary"}`}>{h.value}</dd>
                {h.detail && <dd className="mt-0.5 text-[13px] text-label-secondary">{h.detail}</dd>}
              </div>
            ))}
          </dl>
        )}
      </header>

      <nav aria-label="Blueprint sections" className="mt-6 print:hidden">
        <ol className="flex flex-wrap gap-2 text-[13px]">
          {doc.sections.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="inline-block rounded-full border border-separator bg-surface px-3 py-1 text-label-secondary hover:text-label-primary">
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {doc.sections.map((s) => (
        <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="mt-10 scroll-mt-32 space-y-4 print:mt-8">
          <div>
            <h2 id={`${s.id}-title`} className="font-display text-[26px] leading-tight tracking-[-0.01em] text-label-primary">
              {s.title}
            </h2>
            {s.intro && <p className="mt-1 text-[15px] text-label-secondary">{s.intro}</p>}
          </div>
          {s.blocks.map((b, i) => (
            <BlockView key={i} block={b} />
          ))}
        </section>
      ))}

      <footer className="mt-12 border-t border-separator pt-4 text-[12px] text-label-secondary">
        Methodology {doc.versions.methodology} · economics model {doc.versions.economicsModel} · evaluator {doc.versions.evaluator} · catalog {doc.versions.catalog}.
        This record lets HeyPsych explain exactly how this report was produced, even after prices or rules change.
      </footer>
    </article>
  );
}
