// @vitest-environment jsdom
/**
 * usePracticeProject sync behavior against a fake workspace API: guests are
 * untouched; signed-in browsers import, adopt, push and surface conflicts.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// These tests cover signed-in sync, so accounts are switched on here. In the
// shipped build they stay off until NEXT_PUBLIC_ACCOUNTS_ENABLED=true.
vi.mock("@/lib/config/launch", () => ({ ACCOUNTS_ENABLED: true, COMMERCE_UI_ENABLED: false, GAP_SIGNALS_ENABLED: false, closedService: () => null }));
import { usePracticeProject } from "@/app/architect/_components/world/usePracticeProject";
import { createProject, type PracticeProject } from "@/domains/architect/schemas/practice-project";
import { PRACTICE_LINK_KEY } from "../sync";

const STORAGE_KEY = "heypsych.architect.project.v3";
const EMAIL = "sync@example.test";

function onboarded(name: string, updatedAt = "2026-12-01T00:00:00.000Z"): PracticeProject {
  const base = createProject({ id: `p_${name}`, now: updatedAt, name });
  return {
    ...base,
    onboardingComplete: true,
    updatedAt,
    profile: { ...base.profile, roles: ["therapist"], size: "solo", delivery: "hybrid", payment: "cash", states: ["CA"], services: ["psychotherapy"] },
  };
}

interface FakeServer {
  practices: Map<string, { revision: number; project: PracticeProject }>;
  calls: string[];
}

function installFetch(server: FakeServer, signedIn = true) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    server.calls.push(`${method} ${url}`);
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    const reply = (status: number, data: unknown) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
    const summary = (id: string) => ({ id, name: server.practices.get(id)!.project.name, revision: server.practices.get(id)!.revision, catalogVersion: null, createdAt: "", updatedAt: "" });
    if (url === "/api/account/me") return reply(200, signedIn ? { account: { email: EMAIL }, entitlements: ["account.sync"] } : { account: null, entitlements: [] });
    if (url === "/api/workspace/practices" && method === "GET") return reply(200, { practices: [...server.practices.keys()].reverse().map(summary) });
    if (url === "/api/workspace/practices" && method === "POST") {
      const id = `srv-${server.practices.size + 1}`;
      server.practices.set(id, { revision: 1, project: body.project });
      return reply(201, { practice: { ...summary(id), project: body.project } });
    }
    const m = url.match(/^\/api\/workspace\/practices\/([^/]+)$/);
    if (m) {
      const p = server.practices.get(m[1]);
      if (!p) return reply(404, { error: "Not found." });
      if (method === "GET") return reply(200, { practice: { ...summary(m[1]), project: p.project } });
      if (method === "PUT") {
        if (body.baseRevision !== p.revision) return reply(409, { error: "conflict", conflict: { serverProject: p.project, serverRevision: p.revision } });
        p.revision += 1;
        p.project = body.project;
        return reply(200, { practice: { ...summary(m[1]), project: p.project } });
      }
    }
    return reply(500, { error: `unexpected ${method} ${url}` });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const setHint = (on: boolean) => {
  document.cookie = on ? "hp_signed_in=1; path=/" : "hp_signed_in=; path=/; max-age=0";
};

beforeEach(() => {
  window.localStorage.clear();
  setHint(false);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("usePracticeProject sync", () => {
  it("guests: no account request at all, local saving unchanged", async () => {
    const server: FakeServer = { practices: new Map(), calls: [] };
    const fetchMock = installFetch(server, false);
    const { result } = renderHook(() => usePracticeProject());
    await waitFor(() => expect(result.current.isHydrated).toBe(true));
    act(() => result.current.rename("Guest practice"));
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!).name).toBe("Guest practice"), { timeout: 3000 });
    await new Promise((r) => setTimeout(r, 1700));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.syncState).toBe("local");
    expect(result.current.account).toBeNull();
  });

  it("leaving the page before the autosave fires still saves the last edit (sign-in link race)", async () => {
    const server: FakeServer = { practices: new Map(), calls: [] };
    installFetch(server, false);
    const { result, unmount } = renderHook(() => usePracticeProject());
    await waitFor(() => expect(result.current.isHydrated).toBe(true));
    act(() => result.current.rename("Edited just before leaving"));
    // No wait for the debounce: the page is hidden at once (opening a link).
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!).name).toBe("Edited just before leaving");

    act(() => result.current.rename("Edited before an in-app navigation"));
    unmount();
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!).name).toBe("Edited before an in-app navigation");
  });

  it("first sign-in with local work and an empty account imports it once and links it", async () => {
    setHint(true);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(onboarded("Local work")));
    const server: FakeServer = { practices: new Map(), calls: [] };
    installFetch(server);
    const { result } = renderHook(() => usePracticeProject());
    await waitFor(() => expect(result.current.syncState).toBe("saved"), { timeout: 3000 });
    expect(server.practices.size).toBe(1);
    expect(server.practices.get("srv-1")!.project.name).toBe("Local work");
    expect(JSON.parse(window.localStorage.getItem(PRACTICE_LINK_KEY)!)).toMatchObject({ email: EMAIL, practiceId: "srv-1", revision: 1 });
    expect(result.current.practiceId).toBe("srv-1");
  });

  it("a new device with nothing local adopts the account's practice", async () => {
    setHint(true);
    const server: FakeServer = { practices: new Map([["srv-9", { revision: 4, project: onboarded("From laptop") }]]), calls: [] };
    installFetch(server);
    const { result } = renderHook(() => usePracticeProject());
    await waitFor(() => expect(result.current.project?.name).toBe("From laptop"), { timeout: 3000 });
    expect(result.current.syncState).toBe("saved");
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!).name).toBe("From laptop");
  });

  it("edits push with the seen revision; a change elsewhere becomes a conflict, resolved either way", async () => {
    setHint(true);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(onboarded("Shared")));
    const server: FakeServer = { practices: new Map(), calls: [] };
    installFetch(server);
    const { result } = renderHook(() => usePracticeProject());
    await waitFor(() => expect(result.current.syncState).toBe("saved"), { timeout: 3000 });

    act(() => result.current.rename("Shared v2"));
    await waitFor(() => expect(server.practices.get("srv-1")!.revision).toBe(2), { timeout: 4000 });
    expect(server.practices.get("srv-1")!.project.name).toBe("Shared v2");

    // Another device saves revision 3.
    server.practices.get("srv-1")!.revision = 3;
    server.practices.get("srv-1")!.project = { ...server.practices.get("srv-1")!.project, name: "Edited on laptop" };

    act(() => result.current.rename("Edited on phone"));
    await waitFor(() => expect(result.current.syncState).toBe("conflict"), { timeout: 4000 });
    expect(result.current.conflict).toMatchObject({ serverRevision: 3 });
    expect(result.current.conflict!.server.name).toBe("Edited on laptop");
    expect(server.practices.get("srv-1")!.project.name).toBe("Edited on laptop"); // nothing overwritten

    act(() => result.current.keepLocal());
    await waitFor(() => expect(server.practices.get("srv-1")!.project.name).toBe("Edited on phone"), { timeout: 3000 });
    expect(server.practices.get("srv-1")!.revision).toBe(4);
    expect(result.current.conflict).toBeNull();
  });

  it("keepServer takes the other device's version here", async () => {
    setHint(true);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(onboarded("Mine", "2026-12-05T00:00:00.000Z")));
    window.localStorage.setItem(PRACTICE_LINK_KEY, JSON.stringify({ email: EMAIL, practiceId: "srv-1", revision: 1, syncedUpdatedAt: "2026-12-01T00:00:00.000Z" }));
    const server: FakeServer = { practices: new Map([["srv-1", { revision: 2, project: onboarded("Theirs") }]]), calls: [] };
    installFetch(server);
    const { result } = renderHook(() => usePracticeProject());
    await waitFor(() => expect(result.current.syncState).toBe("conflict"), { timeout: 3000 });
    act(() => result.current.keepServer());
    await waitFor(() => expect(result.current.project?.name).toBe("Theirs"));
    expect(result.current.syncState).toBe("saved");
    expect(server.practices.get("srv-1")!.revision).toBe(2);
  });
});
