/**
 * Professional report fabric — the document model.
 *
 * A report is data: typed sections made of a small set of blocks. Composers
 * (pure functions over the Living Practice Model and the catalog) produce
 * documents; renderers (web, print) present them. A new deliverable adds a
 * composer, not a new report engine, and a document stored at purchase time
 * stays renderable and explainable after the catalog or model changes.
 *
 * Blocks carry text that was computed or drawn from records. Nothing in a
 * block is free-form generated prose that could introduce an unsupported
 * claim.
 */

/** 1.1.0: functions grouped by stage, tools already in use, partly covered work, and what to know before choosing. */
export const BLUEPRINT_METHODOLOGY_VERSION = "1.1.0";

export type Tone = "neutral" | "positive" | "caution" | "negative";

/** Where a value came from. Printed beside assumptions so nothing is mistaken for a fact. */
export type Provenance = "yours" | "example" | "catalog" | "computed";

export type Cell = string | { text: string; tone?: Tone; href?: string; strong?: boolean };

export type Block =
  | { type: "paragraph"; text: string }
  | {
      type: "metrics";
      items: { label: string; value: string; detail?: string; tone?: Tone }[];
    }
  | {
      type: "facts";
      items: { label: string; value: string; provenance?: Provenance; detail?: string }[];
    }
  | {
      type: "table";
      caption?: string;
      columns: { label: string; align?: "left" | "right" }[];
      rows: Cell[][];
      footer?: Cell[];
      note?: string;
    }
  | {
      type: "list";
      style: "bullet" | "numbered" | "check";
      items: { text: string; detail?: string; tone?: Tone }[];
    }
  | { type: "callout"; tone: Tone; title: string; text: string }
  | {
      type: "cashflow";
      /** Monthly operating cash flow and the running total, in cents. */
      months: { month: number; netCents: number; cumulativeCents: number }[];
      startupCents: number;
    }
  | {
      type: "sources";
      items: { label: string; url?: string; checked?: string; note?: string }[];
    };

export interface BlueprintSection {
  id: string;
  title: string;
  intro?: string;
  blocks: Block[];
}

export interface BlueprintDocument {
  kind: "practice-launch-blueprint";
  /** Report id (the order id for purchases, a fixed id for samples). */
  id: string;
  title: string;
  practiceName: string;
  /** ISO timestamp of generation. */
  generatedAt: string;
  /** Fictional demonstration data, never a customer's practice. */
  sample: boolean;
  /** Everything needed to explain this document later. */
  versions: {
    methodology: string;
    economicsModel: string;
    catalog: string;
    evaluator: string;
  };
  headline: { label: string; value: string; detail?: string; tone?: Tone }[];
  sections: BlueprintSection[];
}
