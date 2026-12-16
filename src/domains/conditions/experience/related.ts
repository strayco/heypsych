/**
 * Condition names in a record ("Anxiety Disorders", "Thyroid dysfunction")
 * linked to HeyPsych pages, only when one clearly matches by name or alias.
 * Anything without a clear match stays plain text: a wrong link is worse
 * than none.
 */
import { getByTypeLocal } from "@/lib/data/local-queries";

export interface RelatedLink {
  name: string;
  href?: string;
}

let index: Map<string, string> | null = null;
const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();

function build(): Map<string, string> {
  const m = new Map<string, string>();
  for (const e of getByTypeLocal("condition")) {
    const href = `/conditions/${e.slug}`;
    const aliases = Array.isArray((e.metadata as { aliases?: unknown })?.aliases) ? ((e.metadata as { aliases: unknown[] }).aliases.filter((a) => typeof a === "string") as string[]) : [];
    for (const n of [e.name, ...aliases]) {
      const k = norm(n);
      if (k && !m.has(k)) m.set(k, href);
    }
  }
  return m;
}

export function linkConditions(names: unknown, selfSlug: string): RelatedLink[] {
  if (!Array.isArray(names)) return [];
  index ??= build();
  const seen = new Set<string>();
  const out: RelatedLink[] = [];
  for (const raw of names) {
    if (typeof raw !== "string" || !raw.trim()) continue;
    const k = norm(raw);
    const candidates = [k, k.replace(/s$/, ""), k.replace(/ disorders$/, " disorder"), k.replace(/ disorders$/, "")];
    const href = candidates.map((c) => index!.get(c)).find((h): h is string => !!h);
    const name = raw.replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+/g, " ").trim();
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push({ name, href: href && href !== `/conditions/${selfSlug}` ? href : undefined });
  }
  return out;
}
