// The sample Blueprint: a real one, composed for a fictional practice by the
// same composer, engines and catalog as every Blueprint. The intro page
// previews it and /blueprint/example shows it in full; one request composes
// it once for both.

import { cache } from "react";
import { loadArchitectCatalog } from "@/domains/architect/services/architect-catalog";
import { composeBlueprint } from "@/domains/blueprint/compose";
import { buildSampleProject, SAMPLE_GENERATED_AT, SAMPLE_REPORT_ID } from "@/domains/blueprint/sample";

export const getSampleBlueprint = cache(async () => {
  const catalog = await loadArchitectCatalog();
  const project = buildSampleProject(catalog.metadataMap, catalog.displayMap);
  return composeBlueprint({
    project,
    metadataMap: catalog.metadataMap,
    displayMap: catalog.displayMap,
    catalogVersion: catalog.version,
    id: SAMPLE_REPORT_ID,
    generatedAt: SAMPLE_GENERATED_AT,
    sample: true,
  });
});
