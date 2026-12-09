/**
 * Foundry: turn research notes into contract-shaped candidates.
 *
 *   npx tsx scripts/foundry/draft.ts <notes.json> <candidates.json>
 *
 * Notes are what the researcher (an AI agent or a person) found: entity,
 * attribute, proposed value, the exact quotes and where they were read, and
 * the V4 field changes. This script fills in the existing value from the
 * reviewed record and builds the full overlay from it, so a researcher
 * cannot accidentally drop fields. It checks nothing; validate.ts does.
 */

import "./_node-env";
import fs from "node:fs";
import { CANDIDATE_CONTRACT_VERSION, CandidateUpdateZ, type CandidateUpdate } from "@/domains/intelligence/asset";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";

interface Note {
  id: string;
  domain: CandidateUpdate["domain"];
  slug: string;
  attribute: string;
  proposedValue: unknown;
  changeKind: CandidateUpdate["changeKind"];
  sources: CandidateUpdate["sources"];
  /** Fields to set on the record: `pricing` is merged into the reviewed pricing; others replace. */
  set: Record<string, unknown>;
  riskTier?: CandidateUpdate["riskTier"];
  uncertainty?: string[];
  contradictions?: string[];
  gapId?: string;
  effectiveDate?: string;
}

function get(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), obj);
}

async function main() {
  const [notesPath, outPath] = process.argv.slice(2);
  if (!notesPath || !outPath) throw new Error("usage: draft.ts <notes.json> <candidates.json>");
  const notes = JSON.parse(fs.readFileSync(notesPath, "utf8")) as { researcher: "ai-agent" | "human"; notes: Note[] };
  const out: CandidateUpdate[] = [];
  for (const n of notes.notes) {
    const base = await ClinicianToolService.getBaseTool(n.slug);
    if (!base) throw new Error(`No reviewed record ${n.slug}`);
    const overlay: Record<string, unknown> = {};
    for (const [field, value] of Object.entries(n.set)) {
      overlay[field] = field === "pricing" && base.pricing ? { ...base.pricing, ...(value as object) } : value;
    }
    out.push(
      CandidateUpdateZ.parse({
        contractVersion: CANDIDATE_CONTRACT_VERSION,
        id: n.id,
        domain: n.domain,
        entity: { kind: "clinician-product", slug: n.slug },
        attribute: n.attribute,
        existingValue: get(base, n.attribute) ?? null,
        proposedValue: n.proposedValue,
        overlay,
        changeKind: n.changeKind,
        sources: n.sources,
        effectiveDate: n.effectiveDate,
        riskTier: n.riskTier ?? "nonclinical-fact",
        uncertainty: n.uncertainty ?? [],
        contradictions: n.contradictions ?? [],
        producedBy: { pipeline: "foundry/pricing-research", version: "1.0.0", researcher: notes.researcher },
        gapId: n.gapId,
      })
    );
  }
  fs.writeFileSync(outPath, `${JSON.stringify(out, null, 2)}\n`);
  console.log(`wrote ${out.length} candidates to ${outPath}`);
}

main().then(() => process.exit(0), (error) => {
  console.error(error);
  process.exit(1);
});
