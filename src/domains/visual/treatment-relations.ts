/**
 * How a treatment relates to the others, from the records: the medication
 * family it belongs to, the other therapies used for its main use, and the
 * curated comparisons that include it. Server only (reads the local files,
 * once per process for the family index).
 */

import { existsSync, readdirSync, readFileSync } from "fs";
import { join } from "path";
import { loadTreatment } from "@/lib/comparison/treatment-loader";
import { loadTreatmentHub, MEDICATION_FAMILIES, medicationFamily } from "@/domains/hubs/treatment-hub";
import { getTreatmentsForCondition } from "@/domains/treatments/experience/treatments-for-condition";
import type { TreatmentV3 } from "@/lib/schemas/treatment-v3";
import { definitionOf, displayTitle } from "./treatment-visuals";

export interface RelatedTreatment {
  slug: string;
  name: string;
  summary: string | null;
}

let familyIndex: Promise<Map<string, RelatedTreatment[]>> | null = null;

function families(): Promise<Map<string, RelatedTreatment[]>> {
  familyIndex ??= loadTreatmentHub("medication").then(({ items }) => {
    const map = new Map<string, RelatedTreatment[]>();
    for (const item of items) {
      const id = item.groups[0];
      if (!id || id === "other") continue;
      const list = map.get(id) ?? [];
      list.push({ slug: item.href.replace("/treatments/", ""), name: item.title, summary: item.subtitle ?? null });
      map.set(id, list);
    }
    return map;
  });
  return familyIndex;
}

/** A medicine's family ("SSRIs") and the other medicines in it, as the medications hub shelves them. */
export async function familyOf(t: TreatmentV3): Promise<{ id: string; label: string; members: RelatedTreatment[] } | null> {
  if (t.taxonomy?.modality !== "medication") return null;
  const id = medicationFamily((t.taxonomy as { drug_classes?: string[] }).drug_classes, t.identity.slug);
  const family = MEDICATION_FAMILIES.find((f) => f.id === id);
  if (!family) return null;
  const members = ((await families()).get(id) ?? []).filter((m) => m.slug !== t.identity.slug);
  return members.length ? { id, label: family.label, members } : null;
}

/**
 * Other therapies (or complementary approaches, for one of those) used for a
 * condition, usual first choices first, each with its one-line summary.
 */
export async function relatedApproaches(t: TreatmentV3, conditionSlug: string, limit = 6): Promise<RelatedTreatment[]> {
  const modality = t.taxonomy?.modality;
  const same = modality === "alternative" ? ["alternative", "therapy"] : ["therapy"];
  // The usual first choices, then approaches whose record names this as a
  // main use; never an alphabetical fill from passing mentions.
  const list = (await getTreatmentsForCondition(conditionSlug))
    .filter((r) => same.includes(r.modality) && r.slug !== t.identity.slug && (r.weight < 0 || r.use === "primary"))
    .sort((a, b) => a.weight - b.weight || a.name.localeCompare(b.name))
    .slice(0, limit);
  const out: RelatedTreatment[] = [];
  for (const r of list) {
    const record = await loadTreatment(r.slug);
    out.push({ slug: r.slug, name: record ? displayTitle(record) : r.name, summary: record ? definitionOf(record) : null });
  }
  return out;
}

export interface CuratedComparison {
  slug: string;
  name: string;
  /** The two treatment slugs it compares. */
  slugs: [string, string];
  description: string | null;
  /** ISO date of its last update. */
  updated: string | null;
}

let curated: CuratedComparison[] | null = null;

/** Editorial comparisons in data/treatments/compare, by the treatments they compare. */
export function curatedComparisons(): CuratedComparison[] {
  if (curated) return curated;
  const dir = join(process.cwd(), "data/treatments/compare");
  if (!existsSync(dir)) return (curated = []);
  curated = readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => {
      try {
        const d = JSON.parse(readFileSync(join(dir, f), "utf8")) as { slug?: string; name?: string; description?: string; editorial?: { lastUpdated?: string }; entities?: { entity_a?: { slug?: string }; entity_b?: { slug?: string } } };
        const a = d.entities?.entity_a?.slug;
        const b = d.entities?.entity_b?.slug;
        return d.slug && d.name && a && b ? { slug: d.slug, name: d.name, slugs: [a, b] as [string, string], description: d.description ?? null, updated: d.editorial?.lastUpdated ?? null } : null;
      } catch {
        return null;
      }
    })
    .filter((c): c is CuratedComparison => c !== null);
  return curated;
}

export function curatedComparisonsFor(slug: string): CuratedComparison[] {
  return curatedComparisons().filter((c) => c.slugs.includes(slug));
}
