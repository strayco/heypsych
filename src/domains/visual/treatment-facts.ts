/**
 * Treatment records → the facts the condition comparison shows. Server only
 * (reads the local treatment files). Every value is the record's own; a
 * field the record lacks comes back empty and is shown as unknown. Onset is
 * when people first notice a difference (never a pharmacology clause), the
 * kind is the class as people say it, and a side effect carries a rate only
 * when the record gives one clean figure.
 */

import { loadTreatment } from "@/lib/comparison/treatment-loader";
import { buildTreatmentExperience } from "@/domains/treatments/experience/model";
import type { TreatmentFacts } from "./condition-visuals";
import { classLine, onsetClause, rateOf } from "./treatment-visuals";

export async function loadTreatmentFacts(slugs: string[]): Promise<Map<string, TreatmentFacts>> {
  const out = new Map<string, TreatmentFacts>();
  for (const slug of slugs) {
    const t = await loadTreatment(slug);
    if (!t) continue;
    const x = buildTreatmentExperience(t);
    const delivery = ((t.clinical_profile as Record<string, unknown> | undefined)?.delivery ?? {}) as { routes?: unknown; format?: unknown; session_duration?: { display?: unknown } };
    const words = (v: unknown) => (Array.isArray(v) ? v.filter((w): w is string => typeof w === "string" && w.trim().length > 0) : []);
    // Only a single clean figure is a rate; "up to 40% in some trials" is not "40 in 100".
    const rated = x.sideEffects.map((e) => {
      const r = rateOf(e.incidence);
      return { effect: e.effect, per100: r.low !== null && r.low === r.high ? Math.max(1, Math.round(r.low)) : null };
    });
    out.set(slug, {
      kind: classLine(t) ?? x.kind,
      onset: onsetClause(t),
      routes: words(delivery.routes),
      formats: words(delivery.format),
      sessionLength: typeof delivery.session_duration?.display === "string" ? delivery.session_duration.display : null,
      sideEffects: rated.sort((a, b) => (b.per100 ?? -1) - (a.per100 ?? -1)),
    });
  }
  return out;
}
