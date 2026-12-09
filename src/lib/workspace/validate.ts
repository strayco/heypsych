/**
 * Request validation for workspace routes. Server only.
 */

import { z } from "zod";
import { PracticeProjectZ } from "@/domains/architect/schemas/practice-project";
import { DECISION_MAX_BYTES } from "./types";

const CatalogVersionZ = z.string().max(80).nullable().optional();

export const CreatePracticeZ = z.object({ project: PracticeProjectZ, catalogVersion: CatalogVersionZ });

export const UpdatePracticeZ = z.object({
  project: PracticeProjectZ,
  baseRevision: z.number().int().min(1),
  catalogVersion: CatalogVersionZ,
});

const DecisionZ = z
  .unknown()
  .nullable()
  .optional()
  .refine((v) => v === undefined || v === null || Buffer.byteLength(JSON.stringify(v), "utf8") <= DECISION_MAX_BYTES, {
    message: `Decision is larger than ${DECISION_MAX_BYTES} bytes`,
  });

export const CreateScenarioZ = z.object({
  practiceId: z.string().uuid(),
  kind: z.enum(["architecture", "economics", "combined"]),
  name: z.string().trim().min(1).max(120),
  project: PracticeProjectZ,
  decision: DecisionZ,
  catalogVersion: CatalogVersionZ,
});

export const UpdateScenarioZ = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    project: PracticeProjectZ.optional(),
    decision: DecisionZ,
    catalogVersion: CatalogVersionZ,
  })
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to change" });

export function issuePaths(error: z.ZodError): string[] {
  return error.issues.slice(0, 5).map((i) => i.path.join(".") || "(root)");
}
