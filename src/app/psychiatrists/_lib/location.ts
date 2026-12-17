/**
 * The directory's one location field, read into what the registry searches
 * by: a 5-digit ZIP code, a state (code or name), or a city with or without
 * its state ("Austin, TX", "Austin Texas"). Pure, and shared with the tests.
 */

export const STATES: [string, string][] = [
  ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"], ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "District of Columbia"], ["FL", "Florida"], ["GA", "Georgia"],
  ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"],
  ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"],
  ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"], ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"],
  ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"], ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
  ["PR", "Puerto Rico"],
];

export interface ParsedLocation {
  zip: string | null;
  state: string | null;
  city: string | null;
}

const CODE = new Map(STATES.map(([code]) => [code, code]));
const NAME = new Map(STATES.map(([code, name]) => [name.toLowerCase(), code]));

function stateOf(text: string): string | null {
  const t = text.trim().replace(/\.$/, "");
  return CODE.get(t.toUpperCase()) ?? NAME.get(t.toLowerCase()) ?? null;
}

export function parseLocation(input: string): ParsedLocation | null {
  const text = input.trim().replace(/\s+/g, " ");
  if (!text) return null;
  const zip = text.match(/\b(\d{5})(?:-\d{4})?\b/)?.[1];
  if (zip) return { zip, state: null, city: null };
  if (/\d/.test(text)) return null;
  const whole = stateOf(text);
  if (whole) return { zip: null, state: whole, city: null };
  const comma = text.split(",");
  if (comma.length === 2) {
    const state = stateOf(comma[1]);
    const city = comma[0].trim();
    if (state && city) return { zip: null, state, city };
    if (city && !comma[1].trim()) return { zip: null, state: null, city };
  }
  // "Austin TX", "Salt Lake City Utah": a trailing state name or code.
  for (const [code, name] of STATES) {
    for (const suffix of [name, code]) {
      const re = new RegExp(`^(.+?)\\s+${suffix.replace(/\s+/g, "\\s+")}$`, "i");
      const m = text.match(re);
      if (m && m[1].trim().length > 1) return { zip: null, state: code, city: m[1].trim() };
    }
  }
  return text.length > 1 ? { zip: null, state: null, city: text } : null;
}

export const SPECIALTIES: { id: string; label: string }[] = [
  { id: "child_adolescent", label: "Child and adolescent" },
  { id: "addiction", label: "Addiction" },
  { id: "geriatric", label: "Geriatric" },
  { id: "forensic", label: "Forensic" },
];

/** A registry specialty in words: "Psychiatry & Neurology, Addiction Psychiatry" → "Addiction Psychiatry". */
export function specialtyName(key: string): string {
  const own = SPECIALTIES.find((s) => s.id === key);
  if (own) return `${own.label} psychiatry`;
  return key.replace(/^Psychiatry & Neurology,\s*/i, "").replace(/_/g, " ");
}
