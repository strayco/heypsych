/**
 * Server-side: the urgent-help lines from the crisis records, for the Find
 * care pages. Import only from server components (it reads data files).
 */

import { loadCrisisResources } from "@/lib/loaders/support-community-loader";
import { urgentLinesFrom, type UrgentLines } from "@/domains/patient-support/urgent-lines";

export async function loadUrgentLines(): Promise<UrgentLines> {
  try {
    return urgentLinesFrom(await loadCrisisResources());
  } catch {
    // The contract's hardcoded lines; urgent help never waits on a file.
    return urgentLinesFrom([]);
  }
}
