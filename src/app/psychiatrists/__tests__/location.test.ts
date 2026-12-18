import { describe, expect, it } from "vitest";
import { parseLocation, specialtyName } from "../_lib/location";
import { readable, specialtyLabel, npiFromSlug } from "../_lib/registry";

describe("the directory's one location field", () => {
  it("reads ZIP codes, states, and cities with or without their state", () => {
    expect(parseLocation("78701")).toEqual({ zip: "78701", state: null, city: null });
    expect(parseLocation("Texas")).toEqual({ zip: null, state: "TX", city: null });
    expect(parseLocation("tx")).toEqual({ zip: null, state: "TX", city: null });
    expect(parseLocation("Austin, TX")).toEqual({ zip: null, state: "TX", city: "Austin" });
    expect(parseLocation("Salt Lake City Utah")).toEqual({ zip: null, state: "UT", city: "Salt Lake City" });
    expect(parseLocation("New York, New York")).toEqual({ zip: null, state: "NY", city: "New York" });
    expect(parseLocation("Springfield")).toEqual({ zip: null, state: null, city: "Springfield" });
  });

  it("refuses what it cannot search by", () => {
    expect(parseLocation("")).toBeNull();
    expect(parseLocation("1234")).toBeNull();
  });
});

describe("registry facts read cleanly and are never filled in", () => {
  it("sets capitals in ordinary case and keeps specialties in words", () => {
    expect(readable("GREGORY AAEN")).toBe("Gregory Aaen");
    expect(readable("Already Mixed")).toBe("Already Mixed");
    expect(specialtyLabel("Psychiatry & Neurology, Child & Adolescent Psychiatry")).toBe("Child & Adolescent Psychiatry");
    expect(specialtyName("child_adolescent")).toBe("Child and adolescent psychiatry");
    expect(npiFromSlug("dr-jane-doe-1234567890")).toBe("1234567890");
    expect(npiFromSlug("dr-jane-doe")).toBeNull();
  });
});
