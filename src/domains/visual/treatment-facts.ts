/**
 * Treatment records → the facts the condition comparison shows. Server only
 * (reads the local treatment files). Every value is the record's own; a
 * field the record lacks comes back empty and is shown as unknown.
 */

import { loadTreatment } from "@/lib/comparison/treatment-loader";
import { buildTreatmentExperience } from "@/domains/treatments/experience/model";
import type { TreatmentFacts } from "./condition-visuals";

export async function loadTreatmentFacts(slugs: string[]): Promise<Map<string, TreatmentFacts>> {
  const out = new Map<string, TreatmentFacts>();
  for (const slug of slugs) {
    const t = await loadTreatment(slug);
    if (!t) continue;
    const x = buildTreatmentExperience(t);
    const delivery = ((t.clinical_profile as Record<string, unknown> | undefined)?.delivery ?? {}) as { routes?: unknown; format?: unknown; session_duration?: { display?: unknown } };
    const words = (v: unknown) => (Array.isArray(v) ? v.filter((w): w is string => typeof w === "string" && w.trim().length > 0) : []);
    out.set(slug, {
      kind: x.kind,
      onset: x.glance.find((g) => g.id === "onset")?.value ?? null,
      routes: words(delivery.routes),
      formats: words(delivery.format),
      sessionLength: typeof delivery.session_duration?.display === "string" ? delivery.session_duration.display : null,
      sideEffects: [...x.sideEffects].sort((a, b) => (b.per100 ?? -1) - (a.per100 ?? -1)).map((e) => ({ effect: e.effect, per100: e.per100 })),
    });
  }
  return out;
}
