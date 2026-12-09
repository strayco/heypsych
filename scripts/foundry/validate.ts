/**
 * Foundry: validate candidates against the reviewed record and live sources.
 *
 *   npx tsx scripts/foundry/validate.ts <candidates.json> [--out validated.json]
 *
 * Re-fetches every cited page and requires the exact quote to be on it;
 * validates the overlay against the V4 schema; checks plausibility;
 * classifies the change; computes downstream impact. Prints one verdict per
 * candidate. Blocked pages are left for a human, never auto-validated.
 */

import "./_node-env";
import fs from "node:fs";
import { CandidateUpdateZ } from "@/domains/intelligence/asset";
import { detectKnowledgeGaps } from "@/domains/intelligence/gaps";
import { loadGapProducts } from "@/lib/foundry/catalog";
import { validateCandidate } from "@/lib/foundry/validate";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";

async function main() {
  const args = process.argv.slice(2);
  const input = args[0];
  const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : input.replace(/\.json$/, ".validated.json");
  const candidates = (JSON.parse(fs.readFileSync(input, "utf8")) as unknown[]).map((c) => CandidateUpdateZ.parse(c));
  const { products } = await loadGapProducts();
  const { frontierAppearances, gaps } = detectKnowledgeGaps({ products, now: Date.now() });
  const priorityByGap = new Map(gaps.map((g) => [g.id, g.priority]));

  const results = [];
  for (const c of candidates) {
    const base = await ClinicianToolService.getBaseTool(c.entity.slug);
    const outcome = await validateCandidate(c, { base, frontierAppearances });
    results.push({ ...outcome, priority: c.gapId ? priorityByGap.get(c.gapId) ?? 0 : 0 });
    const mark = outcome.state === "validated" ? "PASS " : outcome.state === "rejected" ? "REJECT" : "HUMAN ";
    console.log(`${mark} ${c.id}  ${c.entity.slug} ${c.attribute}: ${JSON.stringify(c.existingValue)} → ${JSON.stringify(c.proposedValue)} [${outcome.candidate.changeKind}]`);
    for (const k of outcome.candidate.checks) console.log(`        ${k.ok ? "ok " : "NO "} ${k.check}: ${k.detail}`);
  }
  fs.writeFileSync(out, `${JSON.stringify(results.map((r) => ({ priority: r.priority, candidate: r.candidate })), null, 2)}\n`);
  const count = (s: string) => results.filter((r) => r.state === s).length;
  console.log(`\n${count("validated")} validated, ${count("rejected")} rejected, ${count("candidate")} need a human · wrote ${out}`);
}

main().then(() => process.exit(0), (error) => {
  console.error(error);
  process.exit(1);
});
