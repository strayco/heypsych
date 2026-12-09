/**
 * Foundry: the research queue.
 *
 *   npx tsx scripts/foundry/opportunities.ts [--json out.json] [--top 20]
 *
 * Runs the native knowledge-gap detector over the live Architect catalog and
 * prints what to research next, with the factors behind each priority.
 * Reads anonymous gap-encounter counts when a database is configured.
 * Internal tool: never imported by the product.
 */

import "./_node-env";
import fs from "node:fs";
import { detectKnowledgeGaps } from "@/domains/intelligence/gaps";
import { loadGapProducts } from "@/lib/foundry/catalog";

async function main() {
  const args = process.argv.slice(2);
  const out = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;
  const top = args.includes("--top") ? Number(args[args.indexOf("--top") + 1]) : 20;

  let encounters: Record<string, number> = {};
  if (process.env.SUPABASE_DB_URL || process.env.DATABASE_URL) {
    try {
      const { gapEncounterCounts } = await import("@/lib/foundry/store");
      encounters = await gapEncounterCounts(30);
    } catch (error) {
      console.warn("encounter counts unavailable:", error instanceof Error ? error.message : error);
    }
  }
  const { products, catalogVersion } = await loadGapProducts();
  const t0 = performance.now();
  const run = detectKnowledgeGaps({ products, now: Date.now(), encounters });
  const ms = Math.round(performance.now() - t0);

  console.log(`catalog ${catalogVersion} · ${products.length} products · ${run.gaps.length} gaps · ${ms} ms`);
  for (const t of run.timings) console.log(`  optimizer ${t.practice}: ${t.candidates} setups, ${t.frontier} on frontier, ${t.ms} ms${t.truncated ? " (truncated)" : ""}`);
  console.log("");
  for (const g of run.gaps.slice(0, top)) {
    console.log(`${String(g.priority).padStart(3)}  ${g.id}${g.researchable ? "" : "  [no public source]"}`);
    console.log(`     ${g.title}`);
    console.log(`     ${g.factors.filter((f) => f.contribution > 0).map((f) => `${f.factor}=${f.contribution}`).join(" ")}  ${g.sources.pricingUrl ?? g.sources.websiteUrl ?? ""}`);
  }
  if (out) {
    fs.writeFileSync(out, JSON.stringify({ generatedAt: new Date().toISOString(), catalogVersion, ...run }, null, 2));
    console.log(`\nwrote ${out}`);
  }
}

main().then(() => process.exit(0), (error) => {
  console.error(error);
  process.exit(1);
});
