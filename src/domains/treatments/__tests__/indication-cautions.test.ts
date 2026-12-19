/**
 * A record's secondary indications are uses. A condition the record only
 * warns about ("use with caution if you have depression", "not a treatment
 * for insomnia", "has been reported as a side effect") belongs in
 * `indications.cautions`, which nothing reads as a use: listed as a
 * secondary indication it appeared as "Also used for" on the treatment page
 * and put the medicine on that condition's page.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(process.cwd(), "data/treatments");
const NOT_A_USE =
  /\b(use with (care|caution)|use caution|used with caution|has been reported as a side effect|not used to treat|not indicated|not approved for|not fda[- ]approved for|not an approved use|is not a treatment|not a treatment for|not an anti-anxiety)\b/i;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === "compare" ? [] : files(p);
    return f.endsWith(".json") && !f.includes(".legacy.") ? [p] : [];
  });
}

describe("indications", () => {
  it("lists no caution, warning or side effect as a use", () => {
    const offenders: string[] = [];
    for (const file of files(ROOT)) {
      const record = JSON.parse(readFileSync(file, "utf8"));
      const indications = record?.clinical_profile?.indications ?? {};
      for (const list of ["primary", "secondary"] as const) {
        for (const e of indications[list] ?? []) {
          if (typeof e?.context === "string" && NOT_A_USE.test(e.context)) offenders.push(`${file.replace(ROOT, "")} ${list}: ${e.condition_name}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
