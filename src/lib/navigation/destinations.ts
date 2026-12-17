/**
 * The four destinations (docs/active/PRODUCT.md §2): what the header, the
 * phone menu, the footer and the not-found page offer, and which destination
 * a path belongs to (for the current-page mark).
 */

export interface Destination {
  label: string;
  href: string;
  note: string;
  /** Path prefixes that belong to this destination, for the current-page mark. */
  owns: string[];
  routes: { label: string; href: string }[];
}

export const DESTINATIONS: Destination[] = [
  {
    label: "Understand",
    href: "/conditions",
    note: "Conditions, symptoms and assessment",
    owns: ["/conditions", "/symptoms", "/learn", "/resources/assessments-screeners", "/resources"],
    routes: [
      { label: "Conditions", href: "/conditions" },
      { label: "Symptoms", href: "/symptoms" },
      { label: "Assessments", href: "/resources/assessments-screeners" },
      { label: "Guides", href: "/learn" },
    ],
  },
  {
    label: "Treatment",
    href: "/treatments",
    note: "Medication, therapy and comparisons",
    owns: ["/treatments", "/guide"],
    routes: [
      { label: "Medications", href: "/treatments/medications" },
      { label: "Therapies", href: "/treatments/therapy" },
      { label: "Compare treatments", href: "/treatments/compare" },
    ],
  },
  {
    label: "Find care",
    href: "/find-support",
    note: "Kinds of help, professionals and support",
    owns: ["/find-support", "/psychiatrists", "/resources/support-community", "/tools", "/my-path"],
    routes: [
      { label: "Kinds of help", href: "/find-support" },
      { label: "Psychiatrists", href: "/psychiatrists" },
      { label: "Apps and online care", href: "/tools" },
      { label: "Support lines and groups", href: "/resources/support-community" },
    ],
  },
  {
    label: "Practice",
    href: "/practice",
    note: "Technology and practice design",
    owns: ["/practice", "/architect", "/tools/for-clinicians", "/tools/compare", "/tools/alternatives", "/for-clinicians", "/blueprint"],
    routes: [
      { label: "Technology landscape", href: "/practice" },
      { label: "Practice Architect", href: "/architect" },
      { label: "All practice software", href: "/tools/for-clinicians" },
    ],
  },
];

export const HELP_NOW = "/resources/support-community/immediate-crisis";

/** Pages for vendors and partners belong to HeyPsych itself, not to a destination. */
const NO_DESTINATION = ["/tools/claim", "/tools/list-your-tool", "/tools/become-a-partner"];

/** The destination a path belongs to: the longest matching prefix wins, so /tools/for-clinicians is Practice, not Find care. */
export function destinationFor(pathname: string | null): string | null {
  if (!pathname || NO_DESTINATION.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  let best: { label: string; len: number } | null = null;
  for (const d of DESTINATIONS) {
    for (const prefix of d.owns) {
      if ((pathname === prefix || pathname.startsWith(`${prefix}/`)) && (!best || prefix.length > best.len)) best = { label: d.label, len: prefix.length };
    }
  }
  return best?.label ?? null;
}
