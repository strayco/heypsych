/**
 * A Blueprint as plain text (Markdown), for keeping it outside the site:
 * pasting into notes, an email to an accountant, or a document. The same
 * blocks the screen and print renderers present, in the same order; it adds
 * no wording of its own beyond structure.
 */

import type { Block, BlueprintDocument, Cell } from "./types";

const text = (c: Cell): string => (typeof c === "string" ? c : c.text);
const escapeCell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, " ");

function block(b: Block): string {
  switch (b.type) {
    case "paragraph":
      return b.text;
    case "metrics":
      return b.items.map((m) => `- **${m.label}:** ${m.value}${m.detail ? ` (${m.detail})` : ""}`).join("\n");
    case "facts":
      return b.items.map((f) => `- **${f.label}:** ${f.value}${f.provenance === "example" ? " _(example value)_" : ""}`).join("\n");
    case "table": {
      const head = `| ${b.columns.map((c) => escapeCell(c.label || " ")).join(" | ")} |`;
      const rule = `| ${b.columns.map((c) => (c.align === "right" ? "---:" : "---")).join(" | ")} |`;
      const rows = b.rows.map((r) => `| ${r.map((c) => escapeCell(text(c))).join(" | ")} |`);
      const foot = b.footer ? [`| ${b.footer.map((c) => escapeCell(text(c))).join(" | ")} |`] : [];
      return [b.caption ? `_${b.caption}_` : "", head, rule, ...rows, ...foot, b.note ? `\n${b.note}` : ""].filter(Boolean).join("\n");
    }
    case "list":
      return b.items.map((item, i) => `${b.style === "numbered" ? `${i + 1}.` : "-"} ${item.text}${item.detail ? `: ${item.detail}` : ""}`).join("\n");
    case "callout":
      return `> **${b.title}** ${b.text}`;
    case "cashflow": {
      const lines = b.months.map((m) => `| ${m.month} | ${dollars(m.netCents)} | ${dollars(m.cumulativeCents - b.startupCents)} |`);
      return ["| Month | Operating cash | Running total after setup costs |", "| ---: | ---: | ---: |", ...lines].join("\n");
    }
    case "sources":
      return b.items.map((s) => `- ${s.url ? `[${s.label}](${/^https?:\/\//.test(s.url) ? s.url : `https://heypsych.com${s.url}`})` : s.label}${s.checked ? `, checked ${s.checked}` : ""}${s.note ? `. ${s.note}` : ""}`).join("\n");
  }
}

function dollars(cents: number): string {
  const v = Math.round(Math.abs(cents) / 100).toLocaleString("en-US");
  return `${cents < 0 ? "−" : ""}$${v}`;
}

export function blueprintToMarkdown(doc: BlueprintDocument, opts: { heading?: string; preface?: string[] } = {}): string {
  const out: string[] = [`# ${opts.heading ?? doc.practiceName}`, `HeyPsych ${doc.title}, worked out ${doc.generatedAt.slice(0, 10)}.`];
  for (const p of opts.preface ?? []) out.push(p);
  if (doc.headline.length) out.push(doc.headline.map((h) => `- **${h.label}:** ${h.value}${h.detail ? ` (${h.detail})` : ""}`).join("\n"));
  for (const s of doc.sections) {
    out.push(`## ${s.title}`);
    if (s.intro) out.push(s.intro);
    for (const b of s.blocks) out.push(block(b));
  }
  out.push(`---\nMethodology ${doc.versions.methodology} · economics model ${doc.versions.economicsModel} · evaluator ${doc.versions.evaluator} · catalog ${doc.versions.catalog}.`);
  return `${out.filter(Boolean).join("\n\n")}\n`;
}
