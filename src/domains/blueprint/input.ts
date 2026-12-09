/**
 * What a Launch Blueprint is generated from: one snapshot of the Living
 * Practice Model, taken when the clinician checks out.
 *
 * Professional V1 data boundary: practice configuration and business
 * assumptions only. No patient information exists in this model, and the
 * schema has no field that could carry it.
 */

import { z } from "zod";
import { PracticeProjectZ } from "@/domains/architect/schemas/practice-project";

/** Upper bound on a serialized snapshot, checked before parsing. */
export const BLUEPRINT_INPUT_MAX_BYTES = 200_000;

export const BlueprintInputZ = z.object({
  project: PracticeProjectZ,
});

export type BlueprintInput = z.infer<typeof BlueprintInputZ>;
