import type { ExperimentState, FlagState } from "@/lib/live/config";
import type { PublicConsensus } from "@/domains/consensus/public";

/** Live (Admin-managed) nonclinical settings, resolved on the server. */
export interface ArchitectLive {
  catalogVersion: string;
  draftFlag: FlagState;
  ledgerFlag: FlagState;
  draftCta: ExperimentState;
  draftTitle: string;
  draftBody: string;
  /** Approved HeyPsych Consensus Scores by product slug (display only; never affects ranking or cost). */
  consensus: Record<string, PublicConsensus>;
}
