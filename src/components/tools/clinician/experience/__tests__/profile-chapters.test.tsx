/**
 * Every product profile's on-request chapters, over every publishable
 * record: the same chapters in the same groups, each once, a teaser short
 * enough to show whole on a phone (the index never ends one in an
 * ellipsis), integrations only when the record lists some, and an evidence
 * chapter only for an approved Consensus Score.
 */
import { describe, expect, it } from "vitest";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { buildClinicianToolExperience, ESTIMATE_MAX_PROVIDERS } from "@/domains/tools/clinician-experience/model";
import { buildProfileChapters } from "../profile-chapters";

describe("a profile's chapters", () => {
  it("are the same set, once each, with whole teasers, for every product", async () => {
    const tools = await ClinicianToolService.loadClinicianTools();
    for (const tool of tools) {
      const x = buildClinicianToolExperience(tool, "Practice software");
      const chapters = buildProfileChapters({
        tool,
        x,
        slug: tool.slug,
        maxProviders: ESTIMATE_MAX_PROVIDERS,
        alternatives: [],
        recommendations: [],
        recommendationHref: (s) => `/tools/for-clinicians/x/${s}`,
        comparisons: [],
        compareHref: null,
        consensus: null,
        lastReviewed: null,
      });
      const ids = chapters.map((c) => c.id);
      expect(new Set(ids).size, tool.slug).toBe(ids.length);
      for (const required of ["plans", "security", "sources"]) expect(ids, `${tool.slug} ${required}`).toContain(required);
      expect(ids.includes("integrations"), tool.slug).toBe(x.integrations.length > 0);
      expect(ids.includes("evidence"), tool.slug).toBe(false);
      expect(ids.includes("alternatives"), tool.slug).toBe(false);
      for (const c of chapters) {
        expect(["The product", "Judging it", "Background"], `${tool.slug} ${c.id}`).toContain(c.group);
        if (c.teaser) expect(c.teaser.length, `${tool.slug} ${c.id}: ${c.teaser}`).toBeLessThanOrEqual(42);
      }
      // The security teaser says what the panel says: the yeses, else the noes, never SOC 2 or
      // HITRUST the panel calls "Not stated".
      const security = chapters.find((c) => c.id === "security")?.teaser ?? "";
      const yes = new Set(x.compliance.filter((c) => c.state === "yes").map((c) => c.id));
      const no = new Set(x.compliance.filter((c) => c.state === "no").map((c) => c.id));
      const named = yes.size ? yes : no;
      expect(security.includes("SOC 2"), `${tool.slug}: ${security}`).toBe(named.has("soc2"));
      expect(security.includes("HITRUST"), `${tool.slug}: ${security}`).toBe(named.has("hitrust"));
      expect(security.startsWith("No "), `${tool.slug}: ${security}`).toBe(yes.size === 0 && no.size > 0);
      if (yes.size === 0 && no.size === 0) {
        expect(security, tool.slug).toBe(x.compliance.every((c) => c.state === "na") ? "Does not apply" : "Nothing stated");
      }
    }
  });
});
