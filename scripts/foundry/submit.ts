/**
 * Foundry: put validated (and rejected, for the record) candidates in the
 * review queue.
 *
 *   npx tsx scripts/foundry/submit.ts <candidates.validated.json>
 *
 * Needs a database URL. A candidate a reviewer has already acted on is never
 * replaced by a later run.
 */

import "./_node-env";
import fs from "node:fs";
import { CandidateUpdateZ } from "@/domains/intelligence/asset";
import { submitCandidate } from "@/lib/foundry/store";

async function main() {
  const rows = JSON.parse(fs.readFileSync(process.argv[2], "utf8")) as { priority: number; candidate: unknown }[];
  for (const row of rows) {
    const c = CandidateUpdateZ.parse(row.candidate);
    const r = await submitCandidate(c, row.priority, "foundry/submit");
    console.log(`${r.stored ? "queued " : "skipped"} ${c.id} (${c.reviewState})${r.reason ? `: ${r.reason}` : ""}`);
  }
}

main().then(() => process.exit(0), (error) => {
  console.error(error);
  process.exit(1);
});
