/**
 * The shared data shapes of HeyPsych's visual primitives.
 *
 * Every explanatory visual on the site is one of these, filled from
 * structured records by an adapter (`./condition-visuals.ts`, and others as
 * they are added), and drawn by the matching component in
 * `src/components/visual/`. A page never hand-draws a diagram: it asks an
 * adapter for data, so a new condition, treatment or category gets its
 * visuals from its record alone, and a fix to an adapter reaches every page.
 *
 * Rules every adapter keeps (checked in `__tests__/condition-visuals.test.ts`):
 * nothing is invented or scored; a value the record does not hold is
 * "unknown", never blank or zero; labels are words, never raw data keys.
 */

/** An ordered step people move through. */
export interface PathwayStep {
  id: string;
  title: string;
  detail?: string | null;
  /** A short fact about the step: "About a minute", "45–60 minutes". */
  meta?: string | null;
}

/** A group of related items under one concept. */
export interface Cluster {
  id: string;
  label: string;
  items: string[];
  /** How many more items the record holds beyond those shown. */
  more?: number;
}

/** A point on an ordered axis (ages, weeks) with its notes. */
export interface Stage {
  id: string;
  label: string;
  items: string[];
}

/** One cell of a comparison: what it is, said explicitly. */
export type MatrixCell =
  | { kind: "yes"; text?: string }
  | { kind: "no"; text?: string }
  | { kind: "na"; text?: string }
  | { kind: "unknown"; text?: string }
  | { kind: "text"; text: string };

export interface MatrixRow {
  id: string;
  label: string;
  href?: string;
  sub?: string;
  /** The row this page is about, marked in the table. */
  current?: boolean;
  cells: MatrixCell[];
}

export interface Matrix {
  caption: string;
  columns: string[];
  rows: MatrixRow[];
  note?: string;
}
