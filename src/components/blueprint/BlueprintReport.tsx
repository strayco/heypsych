/**
 * Renders a BlueprintDocument: on screen and on paper, from the same data.
 *
 * It presents what the composer computed and adds nothing: no numbers,
 * claims or wording of its own beyond structural labels. Used by Practice
 * Architect (the practice's own Blueprint), the public sample and purchased
 * reports. Print is first-class: a cover with the headline figures, a
 * contents list, numbered sections, tables that do not split across pages,
 * and link addresses written out.
 */

import Link from "next/link";
import type { Block, BlueprintDocument, Cell, Provenance, Tone } from "@/domains/blueprint/types";

const TONE_TEXT: Record<Tone, string> = {
  neutral: "text-label-primary",
  positive: "text-botanical-800",
  caution: "text-caution-800",
  negative: "text-terracotta-700",
};

const CALLOUT: Record<Tone, string> = {
  neutral: "border-stone-300 bg-stone-50",
  positive: "border-botanical-400 bg-botanical-50",
  caution: "border-caution-400 bg-caution-50",
  negative: "border-terracotta-400 bg-terracotta-50",
};

const PROVENANCE: Record<Provenance, { label: string; className: string }> = {
  yours: { label: "Yours", className: "text-label-tertiary" },
  example: { label: "Example value", className: "text-caution-800" },
  catalog: { label: "Catalog", className: "text-label-tertiary" },
  computed: { label: "Computed", className: "text-label-tertiary" },
};

/** Paper: page size and margins, and what must not split across a page. */
const PRINT_CSS = `
@media print {
  @page { size: letter; margin: 15mm 14mm 17mm; }
  [data-blueprint] { font-size: 10pt; }
  [data-blueprint] h2 { break-after: avoid; }
  [data-blueprint] .bp-keep, [data-blueprint] tr, [data-blueprint] figure { break-inside: avoid; }
  [data-blueprint] .bp-section { break-before: auto; }
  [data-blueprint] a { color: inherit; text-decoration: none; }
}
`;

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

function CellView({ cell }: { cell: Cell }) {
  if (typeof cell === "string") return <>{cell}</>;
  const cls = `${cell.tone ? TONE_TEXT[cell.tone] : ""} ${cell.strong ? "font-semibold" : ""}`;
  if (cell.href) {
    const external = /^https?:\/\//.test(cell.href);
    return external ? (
      <a href={cell.href} className={`${cls} underline decoration-separator underline-offset-2 hover:decoration-current`} rel="noopener noreferrer" target="_blank">
        {cell.text}
      </a>
    ) : (
      <Link href={cell.href} className={`${cls} underline decoration-separator underline-offset-2 hover:decoration-current`}>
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
  const line = months.map((m, i) => `${i === 0 ? "M" : "L"}${(pad.l + bw * i + bw / 2).toFixed(1)},${y(m.cumulativeCents - block.startupCents).toFixed(1)}`).join(" ");
  const summary = `Monthly operating cash flow over ${months.length} months. ${firstPositive ? `Cash flow turns positive in month ${firstPositive}.` : "Cash flow stays negative throughout."} Including one-time startup costs, the running total is lowest at ${money(lowest.v)}${lowest.m ? ` in month ${lowest.m}` : ""} and ends at ${money(
    months[months.length - 1].cumulativeCents - block.startupCents
  )}.`;
  return (
    <figure className="bp-keep m-0">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="h-auto w-full">
        <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="#C9C5BA" strokeWidth={1} />
        {months.map((m, i) => {
          const top = Math.min(y(m.netCents), y(0));
          const h = Math.max(1, Math.abs(y(m.netCents) - y(0)));
          return <rect key={m.month} x={pad.l + bw * i + bw * 0.2} width={bw * 0.6} y={top} height={h} rx={2} fill={m.netCents < 0 ? "#DFA085" : "#8FBA9C"} />;
        })}
        <path d={line} fill="none" stroke="#17432F" strokeWidth={2} />
        {months.map((m, i) =>
          m.month === 1 || m.month % 6 === 0 ? (
            <text key={m.month} x={pad.l + bw * i + bw / 2} y={H - 8} textAnchor="middle" fontSize={11} fill="#686F6A">
              {m.month}
            </text>
          ) : null
        )}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-label-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm bg-evergreen-300" /> A month with more cash in than out
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-sm bg-terracotta-300" /> A month with more cash out than in
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-0.5 w-4 bg-evergreen-800" /> Running total after one-time startup costs
        </span>
        <span>Months 1–{months.length}</span>
      </figcaption>
    </figure>
  );
}

function BlockView({ block, sample = false }: { block: Block; sample?: boolean }) {
  switch (block.type) {
    case "paragraph":
      return <p className="max-w-[46rem] text-[15px] leading-relaxed text-label-secondary">{block.text}</p>;
    case "metrics":
      return (
        <dl className="bp-keep grid grid-cols-2 gap-x-6 gap-y-5 border-y border-separator py-5 lg:grid-cols-4 print:grid-cols-4">
          {block.items.map((m) => (
            <div key={m.label}>
              <dt className="text-[13px] text-label-secondary">{m.label}</dt>
              <dd className={`mt-1 font-display text-[24px] font-semibold leading-tight tracking-[-0.01em] tabular-nums ${m.tone ? TONE_TEXT[m.tone] : "text-label-primary"}`}>{m.value}</dd>
              {m.detail && <dd className="mt-0.5 text-[13px] leading-snug text-label-secondary">{m.detail}</dd>}
            </div>
          ))}
        </dl>
      );
    case "facts":
      return (
        <dl className="bp-keep divide-y divide-separator border-y border-separator">
          {block.items.map((f, i) => (
            <div key={`${f.label}-${i}`} className="grid gap-1 py-2.5 sm:grid-cols-[minmax(0,15rem)_1fr_auto] sm:items-baseline sm:gap-4">
              <dt className="text-[14px] text-label-secondary">{f.label}</dt>
              <dd className="text-[15px] text-label-primary">{f.value}</dd>
              {f.provenance && (() => {
                // A sample practice is fictional: nothing in it is anyone's own figure.
                const p = PROVENANCE[sample && f.provenance === "yours" ? "example" : f.provenance];
                return <dd className={`text-[12.5px] font-medium ${p.className}`}>{p.label}</dd>;
              })()}
            </div>
          ))}
        </dl>
      );
    case "table":
      return (
        <div>
          {/* Focusable so keyboard users can scroll a wide table on a phone. */}
          <div
            className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evergreen-500/50 print:overflow-visible"
            tabIndex={0}
            role="region"
            aria-label={block.caption ?? `Table: ${block.columns.map((c) => c.label).filter(Boolean).join(", ")}`}
          >
            <table className="w-full min-w-[34rem] border-collapse text-left text-[14px] print:min-w-0 print:text-[9.5pt]">
              {block.caption && <caption className="pb-2 text-left text-[14px] font-semibold text-label-primary">{block.caption}</caption>}
              <thead>
                <tr className="border-b-2 border-label-primary/70">
                  {block.columns.map((c, i) => (
                    <th key={i} scope="col" className={`px-3 py-2 text-[12px] font-semibold text-label-secondary first:pl-0 last:pr-0 ${c.align === "right" ? "text-right" : ""}`}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-separator">
                {block.rows.map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, c) => (
                      <td key={c} className={`px-3 py-2.5 align-top text-label-primary first:pl-0 last:pr-0 ${block.columns[c]?.align === "right" ? "text-right tabular-nums" : ""}`}>
                        <CellView cell={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {block.footer && (
                <tfoot>
                  <tr className="border-t-2 border-label-primary/70">
                    {block.footer.map((cell, c) => (
                      <td key={c} className={`px-3 py-3 first:pl-0 last:pr-0 ${block.columns[c]?.align === "right" ? "text-right tabular-nums" : ""}`}>
                        <CellView cell={cell} />
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          {block.note && <p className="mt-2 max-w-[46rem] text-[13px] leading-relaxed text-label-secondary">{block.note}</p>}
        </div>
      );
    case "list": {
      const ListTag = block.style === "numbered" ? "ol" : "ul";
      return (
        <ListTag className={`max-w-[50rem] ${block.style === "check" ? "divide-y divide-separator border-y border-separator" : "space-y-2"} ${block.style === "numbered" ? "list-decimal pl-6 marker:text-label-tertiary" : block.style === "bullet" ? "list-disc pl-5 marker:text-label-quaternary" : ""}`}>
          {block.items.map((item, i) => (
            <li key={i} className={`text-[15px] leading-relaxed ${block.style === "check" ? "bp-keep py-3" : ""}`}>
              <span className={`${item.tone ? TONE_TEXT[item.tone] : "text-label-primary"} ${block.style === "check" ? "font-semibold" : ""}`}>{item.text}</span>
              {item.detail && <span className={`text-label-secondary ${block.style === "check" ? "mt-1 block" : ""}`}>{block.style === "check" ? "" : ": "}{item.detail}</span>}
            </li>
          ))}
        </ListTag>
      );
    }
    case "callout":
      return (
        <div className={`bp-keep max-w-[50rem] border-l-[3px] py-3 pl-4 pr-4 ${CALLOUT[block.tone]}`}>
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
                  <a href={s.url} rel="noopener noreferrer" target="_blank" className="text-label-primary underline decoration-separator underline-offset-2 hover:decoration-current">
                    {s.label}
                  </a>
                ) : (
                  <Link href={s.url} className="text-label-primary underline decoration-separator underline-offset-2 hover:decoration-current">
                    {s.label}
                  </Link>
                )
              ) : (
                <span className="text-label-primary">{s.label}</span>
              )}
              {s.checked && <> · checked {s.checked}</>}
              {s.note && <> · {s.note}</>}
              {s.url && <span className="hidden print:inline"> ({/^https?:\/\//.test(s.url) ? s.url : `heypsych.com${s.url}`})</span>}
            </li>
          ))}
        </ul>
      );
  }
}

export function BlueprintReport({
  doc,
  actions,
  kicker,
  subtitle,
  embedded = false,
}: {
  doc: BlueprintDocument;
  actions?: React.ReactNode;
  kicker?: string;
  subtitle?: string;
  /** Shown inside another page (the public sample): its headings sit one level down. */
  embedded?: boolean;
}) {
  const Title = embedded ? "h2" : "h1";
  const Section = embedded ? "h3" : "h2";
  return (
    <article data-blueprint className="mx-auto w-full max-w-[1000px] px-5 py-10 sm:px-8 print:max-w-none print:px-0 print:py-0" aria-labelledby="blueprint-title">
      <style>{PRINT_CSS}</style>
      {doc.sample && (
        <p role="note" className="mb-8 border-l-[3px] border-caution-400 bg-caution-50 px-4 py-3 text-[14px] text-caution-900">
          <strong>Sample report.</strong> Maple Street Counseling is a fictional practice and its financial assumptions are illustrative, not benchmarks. The tools, prices and rules are HeyPsych&apos;s real catalog.
        </p>
      )}

      {/* The cover: what this is, for which practice, when, and the figures that answer it. */}
      <header className="bp-keep">
        <p className="hp-eyebrow">{kicker ?? `HeyPsych ${doc.title}`}</p>
        <Title id="blueprint-title" className="hp-title mt-3 print:text-[30pt]">
          {doc.practiceName}
        </Title>
        {subtitle && <p className="mt-2.5 text-[16px] text-label-secondary">{subtitle}</p>}
        <p className="mt-2 text-[14px] text-label-tertiary">
          Worked out {formatDate(doc.generatedAt)} · {doc.sample ? "Sample report" : `Report ${doc.id.slice(0, 8).toUpperCase()}`}
        </p>
        {actions && <div className="mt-5 flex flex-wrap gap-2 print:hidden">{actions}</div>}
        {doc.headline.length > 0 && (
          <dl className="mt-8 grid grid-cols-2 border-y border-label-primary/70 lg:grid-cols-4 print:grid-cols-4">
            {doc.headline.map((h, i) => (
              <div
                key={h.label}
                className={[
                  "py-5 pr-4",
                  // Phones: two by two.
                  i % 2 === 1 ? "border-l border-separator pl-4" : "",
                  i < 2 ? "border-b border-separator lg:border-b-0 print:border-b-0" : "",
                  // Desktop and paper: one row.
                  i === 0 ? "lg:pl-0 print:pl-0" : "lg:border-l lg:border-separator lg:pl-5 print:border-l print:border-separator print:pl-4",
                ].join(" ")}
              >
                <dt className="text-[13px] text-label-secondary">{h.label}</dt>
                <dd className={`mt-1.5 font-display text-[28px] font-semibold leading-none tracking-[-0.015em] tabular-nums ${h.tone ? TONE_TEXT[h.tone] : "text-label-primary"}`}>{h.value}</dd>
                {h.detail && <dd className="mt-1.5 text-[13px] leading-snug text-label-secondary">{h.detail}</dd>}
              </div>
            ))}
          </dl>
        )}
      </header>

      <nav aria-labelledby="blueprint-contents" className="bp-keep mt-10">
        <Section id="blueprint-contents" data-heading="sans" className="text-[13px] font-semibold text-label-tertiary">
          Contents
        </Section>
        <ol className="mt-3 grid gap-x-8 gap-y-1.5 text-[14.5px] sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:text-[9pt]">
          {doc.sections.map((s, i) => (
            <li key={s.id} className="flex gap-3">
              <span className="w-5 shrink-0 text-right tabular-nums text-label-tertiary">{i + 1}</span>
              <a href={`#${s.id}`} className="text-label-primary underline decoration-transparent underline-offset-4 hover:decoration-separator">
                {s.title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      {doc.sections.map((s, i) => (
        <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="bp-section mt-14 scroll-mt-28 space-y-5 print:mt-9">
          <div className="border-t border-label-primary/70 pt-4">
            <Section id={`${s.id}-title`} className="flex items-baseline gap-4 font-display text-[26px] font-medium leading-tight tracking-[-0.015em] text-label-primary print:text-[16pt]">
              <span aria-hidden className="w-7 shrink-0 font-sans text-[14px] font-semibold tabular-nums text-label-tertiary">{String(i + 1).padStart(2, "0")}</span>
              <span>{s.title}</span>
            </Section>
            {s.intro && <p className="mt-1.5 pl-11 text-[15px] text-label-secondary">{s.intro}</p>}
          </div>
          <div className="space-y-5 sm:pl-11">
            {s.blocks.map((b, j) => (
              <BlockView key={j} block={b} sample={Boolean(doc.sample)} />
            ))}
          </div>
        </section>
      ))}

      <footer className="mt-16 border-t border-separator pt-4 text-[12px] leading-relaxed text-label-tertiary">
        A model, not a forecast: every figure follows from the assumptions listed, and example values are marked. Methodology {doc.versions.methodology} · economics model {doc.versions.economicsModel} · evaluator {doc.versions.evaluator} · catalog {doc.versions.catalog}. This record lets HeyPsych explain exactly how this report was produced, even after prices or rules change.
      </footer>
    </article>
  );
}
