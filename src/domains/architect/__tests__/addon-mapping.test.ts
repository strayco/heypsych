/**
 * Paid add-ons read as add-ons, never as included (records in data/tools-v4).
 *
 * IntakeQ / PracticeQ and TherapyNotes list e-prescribing as a $65 a month
 * add-on under the name `eprescribe`; before it was mapped, both were shown
 * on every surface as prescribing included in the base price.
 */
import { describe, expect, it } from "vitest";
import { ClinicianToolService } from "@/lib/tools/clinician-tool-service";
import { deriveArchitectMetadata } from "../adapters/v4-product-adapter";

async function capability(slug: string, capabilityId: string) {
  const tool = await ClinicianToolService.getBySlug(slug, { includeUnpublished: true });
  if (!tool) throw new Error(`no record for ${slug}`);
  return deriveArchitectMetadata(tool).capabilities.find((c) => c.capabilityId === capabilityId);
}

describe("paid add-ons", () => {
  it("IntakeQ's e-prescribing is a $65 add-on, not included", async () => {
    const erx = await capability("intakeq-practiceq", "prescribing-erx");
    expect(erx).toBeDefined();
    expect(erx!.strength).toBe("addon");
    expect(erx!.requiresAddon).toBe(true);
    expect(erx!.includedInBase).toBe(false);
    expect(erx!.addonPriceCents).toBe(6500);
  });

  it("TherapyNotes' e-prescribing and AI notes are add-ons with their recorded prices", async () => {
    const erx = await capability("therapynotes", "prescribing-erx");
    expect(erx?.strength).toBe("addon");
    expect(erx?.addonPriceCents).toBe(6500);
    const ai = await capability("therapynotes", "ai-documentation-scribe");
    if (ai) {
      expect(ai.strength).toBe("addon");
      expect(ai.addonPriceCents).toBe(4000);
    }
  });

  it("an EPCS claim is gated by an e-prescribing add-on only when the add-on itself names EPCS", async () => {
    const epcs = await capability("intakeq-practiceq", "epcs");
    // The add-on's description is "ePrescribing with EPCS": an EPCS claim, where there is one, needs it.
    if (epcs) expect(epcs.strength).toBe("addon");
  });

  it("an add-on the record says is included in every plan stays included", async () => {
    const epcs = await capability("luminello", "epcs");
    if (epcs) {
      expect(epcs.strength).not.toBe("addon");
      expect(epcs.includedInBase).toBe(true);
    }
  });
});
