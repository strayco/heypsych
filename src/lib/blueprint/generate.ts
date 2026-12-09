/**
 * Generate a Launch Blueprint on the server from a practice snapshot.
 *
 * The only place a Blueprint is produced for a customer: it loads the same
 * catalog Practice Architect shows (live prices included) and runs the pure
 * composer. Deterministic for a given snapshot, catalog version and time.
 */

import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { composeBlueprint } from "@/domains/blueprint/compose";
import type { BlueprintInput } from "@/domains/blueprint/input";
import type { BlueprintDocument } from "@/domains/blueprint/types";

export async function generateBlueprintDocument(
  input: BlueprintInput,
  meta: { id: string; generatedAt: string; sample?: boolean }
): Promise<BlueprintDocument> {
  const catalog = await loadArchitectCatalog();
  return composeBlueprint({
    project: input.project,
    metadataMap: catalog.metadataMap,
    displayMap: catalog.displayMap,
    catalogVersion: catalog.version,
    id: meta.id,
    generatedAt: meta.generatedAt,
    sample: meta.sample,
  });
}
