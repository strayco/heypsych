/**
 * Foundry: approve one candidate from the command line, through the same
 * review code the Admin page uses (rules, live revision, history, evidence
 * file). For operators and demos; the Admin page is the normal path.
 *
 *   npx tsx scripts/foundry/approve.ts <candidate-id> --by <name> [--override "note"]
 *
 * Needs a database URL. A running Next server picks the change up on its
 * next live-tools cache refresh (the Admin route revalidates immediately).
 */

import "./_node-env";
import { approveCandidate } from "@/lib/foundry/review";

async function main() {
  const args = process.argv.slice(2);
  const id = args[0];
  const by = args.includes("--by") ? args[args.indexOf("--by") + 1] : null;
  if (!id || !by) throw new Error("usage: approve.ts <candidate-id> --by <name> [--override note]");
  const overrideNote = args.includes("--override") ? args[args.indexOf("--override") + 1] : undefined;
  const result = await approveCandidate(id, { actor: by, overrideNote, writeEvidence: true });
  console.log(`${result.candidate.id}: ${result.candidate.reviewState} as live revision ${result.liveRevisionId}`);
  for (const h of result.candidate.history) console.log(`  ${h.at} ${h.by} ${h.action}${h.note ? ` · ${h.note}` : ""}`);
}

main().then(() => process.exit(0), (error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
