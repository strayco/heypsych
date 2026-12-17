/**
 * Which rows of a product's price list are plans. A row the vendor prices
 * per additional provider belongs to its plan (the cost engine folds it into
 * that plan's estimate); it isn't a plan of its own. Shared by the server
 * profile and its pricing island.
 */

import type { ClinicianToolExperience, PriceOption } from "@/domains/tools/clinician-experience/model";

export function planRows(pricing: ClinicianToolExperience["pricing"]): PriceOption[] {
  return pricing.options.filter((o) => !o.estimate || o.estimate.plan === o.name);
}
