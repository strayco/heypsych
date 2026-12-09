import { describe, expect, it } from "vitest";
import { reconcile, type PracticeLink } from "../sync";

const EMAIL = "a@example.test";
const link: PracticeLink = { email: EMAIL, practiceId: "p1", revision: 3, syncedUpdatedAt: "T1" };
const local = (updatedAt: string, hasContent = true) => ({ updatedAt, hasContent });

describe("practice sync rules", () => {
  it("nothing changed: in sync", () => {
    expect(reconcile({ email: EMAIL, local: local("T1"), link, linked: { id: "p1", revision: 3 }, latest: null })).toEqual({ kind: "in-sync", practiceId: "p1" });
  });
  it("only local changed: push on the seen revision", () => {
    expect(reconcile({ email: EMAIL, local: local("T2"), link, linked: { id: "p1", revision: 3 }, latest: null })).toEqual({ kind: "push", practiceId: "p1", baseRevision: 3 });
  });
  it("only the server changed (another device): adopt", () => {
    expect(reconcile({ email: EMAIL, local: local("T1"), link, linked: { id: "p1", revision: 5 }, latest: null })).toEqual({ kind: "adopt", practiceId: "p1" });
  });
  it("both changed: conflict, never a silent overwrite", () => {
    expect(reconcile({ email: EMAIL, local: local("T2"), link, linked: { id: "p1", revision: 5 }, latest: null })).toEqual({ kind: "conflict", practiceId: "p1" });
  });
  it("first sign-in with local work and an empty account: import", () => {
    expect(reconcile({ email: EMAIL, local: local("T9"), link: null, linked: null, latest: null })).toEqual({ kind: "import" });
  });
  it("first sign-in on a new device with no local work: adopt the account's latest", () => {
    expect(reconcile({ email: EMAIL, local: local("T9", false), link: null, linked: null, latest: { id: "p7", revision: 2 } })).toEqual({ kind: "adopt", practiceId: "p7" });
  });
  it("local work and an existing account practice without a link: conflict", () => {
    expect(reconcile({ email: EMAIL, local: local("T9"), link: null, linked: null, latest: { id: "p7", revision: 2 } })).toEqual({ kind: "conflict", practiceId: "p7" });
  });
  it("a link from another account is ignored", () => {
    expect(reconcile({ email: "b@example.test", local: local("T1"), link, linked: { id: "p1", revision: 3 }, latest: null })).toEqual({ kind: "import" });
  });
  it("the linked practice was deleted elsewhere: re-import local work, or do nothing", () => {
    expect(reconcile({ email: EMAIL, local: local("T1"), link, linked: null, latest: null })).toEqual({ kind: "import" });
    expect(reconcile({ email: EMAIL, local: local("T1", false), link, linked: null, latest: null })).toEqual({ kind: "none" });
  });
});
