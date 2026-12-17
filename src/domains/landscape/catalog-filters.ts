/**
 * The choices the catalog's filters offer, from the rows themselves: only
 * needs some product serves (grouped by the atlas's domains), only kinds of
 * practice a reviewer positioned something for, only kinds with products.
 */

import type { PositioningSegment } from "@/lib/schemas/clinician-tool-v4";
import { CLINICIAN_JOBS, PRACTICE_LABELS } from "@/domains/tools/clinician-hub/model";
import { ATLAS_STAGES } from "./atlas";
import type { CatalogRow } from "./catalog";

export function catalogFilters(rows: CatalogRow[]) {
  const served = new Set(rows.flatMap((r) => r.needs));
  const needs = ATLAS_STAGES.map((s) => ({ domain: s.title, options: s.areas.filter((a) => served.has(a.id)).map((a) => ({ id: a.id, title: a.title })) })).filter((g) => g.options.length > 0);
  const positioned = new Set(rows.flatMap((r) => r.practices.map((p) => p.id)));
  const practices = (Object.keys(PRACTICE_LABELS) as PositioningSegment[]).filter((id) => positioned.has(id)).map((id) => ({ id, label: PRACTICE_LABELS[id] }));
  const kinds = CLINICIAN_JOBS.filter((j) => rows.some((r) => r.job === j.slug)).map((j) => ({ slug: j.slug, kind: j.kind }));
  return { needs, practices, kinds };
}
