/**
 * What a product's profile says it covers, over every publishable record:
 * each domain of the work, the needs the record lists with their status in
 * words only when less than included, what qualifies each claim beside it,
 * and the needs the record says nothing about, never as a no.
 */
import { describe, expect, it } from "vitest";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { ATLAS_STAGES } from "../atlas";
import { coverageByDomain, profileCoverage } from "../profile";

describe("what a profile says a product covers", () => {
  it("reads every domain, with each need once, for every product", async () => {
    const tools = await ClinicianToolService.loadClinicianTools();
    expect(tools.length).toBeGreaterThan(20);
    for (const tool of tools) {
      const domains = coverageByDomain(profileCoverage(tool));
      expect(domains.map((d) => d.id), tool.slug).toEqual(ATLAS_STAGES.map((s) => s.id));
      for (const d of domains) {
        const ids = [...d.covered.map((c) => c.id), ...d.notListed.map((n) => n.id)];
        expect(new Set(ids).size, `${tool.slug} ${d.id}`).toBe(ids.length);
        for (const c of d.covered) {
          expect(c.href).toBe(`/practice#${c.id}`);
          // Status words, never a bare "no"; a record's silence is "not in our records".
          if (c.status) expect(["in part", "a paid add-on", "through an integration", "on some plans", "documented as unavailable", "not verified"], `${tool.slug} ${c.id}`).toContain(c.status);
          if (c.qualifier) {
            expect(c.qualifier, `${tool.slug} ${c.id}`).not.toMatch(/(^|\W)no(\W|$)/i);
            // A paid add-on says so once.
            if (c.status === "a paid add-on") expect(c.qualifier, `${tool.slug} ${c.id}`).not.toMatch(/as a paid add-on/);
          }
        }
      }
    }
  });

  it("states SimplePractice's add-ons and gaps beside the needs they qualify", async () => {
    const tool = await ClinicianToolService.getBySlug("simplepractice");
    expect(tool).toBeTruthy();
    const domains = coverageByDomain(profileCoverage(tool!));
    const care = domains.find((d) => d.id === "care")!;
    const notes = care.covered.find((c) => c.id === "ai-notes");
    expect(notes?.status).toBe("a paid add-on");
    const scheduling = domains.find((d) => d.id === "access")!.covered.find((c) => c.id === "scheduling");
    expect(scheduling?.qualifier ?? "").toMatch(/not in our records/);
    // Operations: nothing in its record, said as not in our records rather than as a no.
    expect(domains.find((d) => d.id === "run")!.notListed.length).toBeGreaterThan(0);
  });
});
