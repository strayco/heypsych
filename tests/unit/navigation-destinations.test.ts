import { describe, expect, it } from "vitest";
import { DESTINATIONS, destinationFor } from "@/lib/navigation/destinations";

describe("the four destinations", () => {
  it("are exactly Understand, Treatment, Find care and Practice", () => {
    expect(DESTINATIONS.map((d) => d.label)).toEqual(["Understand", "Treatment", "Find care", "Practice"]);
    expect(DESTINATIONS.map((d) => d.href)).toEqual(["/conditions", "/treatments", "/find-support", "/practice"]);
  });

  it("place every path in the destination it belongs to", () => {
    expect(destinationFor("/conditions/attention-deficit-hyperactivity-disorder")).toBe("Understand");
    expect(destinationFor("/symptoms/insomnia")).toBe("Understand");
    expect(destinationFor("/learn/cbt-explained")).toBe("Understand");
    expect(destinationFor("/treatments/sertraline-zoloft")).toBe("Treatment");
    expect(destinationFor("/treatments/compare/lexapro-vs-zoloft")).toBe("Treatment");
    expect(destinationFor("/find-support")).toBe("Find care");
    expect(destinationFor("/psychiatrists/some-doctor")).toBe("Find care");
    expect(destinationFor("/tools/online-therapy")).toBe("Find care");
    expect(destinationFor("/resources/support-community/immediate-crisis")).toBe("Find care");
    expect(destinationFor("/practice")).toBe("Practice");
    expect(destinationFor("/architect")).toBe("Practice");
    expect(destinationFor("/tools/for-clinicians/ehr-practice-management/intakeq-practiceq")).toBe("Practice");
    expect(destinationFor("/tools/compare/intakeq-practiceq-vs-simplepractice")).toBe("Practice");
    expect(destinationFor("/tools/alternatives/simplepractice")).toBe("Practice");
  });

  it("leave HeyPsych's own pages unmarked", () => {
    expect(destinationFor("/")).toBeNull();
    expect(destinationFor("/about")).toBeNull();
    expect(destinationFor("/tools/claim")).toBeNull();
    expect(destinationFor("/tools/become-a-partner")).toBeNull();
    expect(destinationFor("/practiceX")).toBeNull();
  });
});
