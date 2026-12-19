"use client";

/**
 * Find a psychiatrist: one location field (city and state, or a ZIP code),
 * an optional specialty, and results from the national provider registry
 * (NPPES) that read cleanly: the name in ordinary case, the credential as
 * written, the specialties the registry lists, the city. The registry holds
 * no availability, insurance or telehealth, and nothing here implies them.
 * Searching by name is there for anyone who already knows who they want.
 *
 * Empty and error states say what to try next and offer other ways to find
 * care, with 988 always in reach. Analytics carry filters and counts only.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, MapPin, RefreshCw, Search } from "lucide-react";
import { logger, analytics } from "@/lib/utils/logger";
import { ProviderResult, ProviderSkeleton } from "@/components/care/ProviderResult";
import { UrgentLine } from "@/components/care/UrgentHelp";
import { JourneyNext } from "@/components/care/JourneyNext";
import { BETWEEN_ROUTE } from "@/app/find-support/_lib/routes";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import type { UrgentLines } from "@/domains/patient-support/urgent-lines";
import { parseLocation, SPECIALTIES, specialtyName, type ParsedLocation } from "../_lib/location";

interface ApiProvider {
  slug: string;
  name?: { first?: string; last?: string; credential?: string };
  specialties?: string[];
  business?: { practiceAddress?: { city?: string; state?: string }; phone?: string | null };
}

interface Result {
  slug: string;
  name: string;
  credentials: string;
  specialties: string[];
  city: string;
  state: string;
  phone: string | null;
}

type Status = "idle" | "loading" | "done" | "error";

const PER_PAGE = 20;
const CONTAINER = "mx-auto max-w-[1320px] px-5 sm:px-8";
const field =
  "h-12 w-full rounded-[14px] border border-separator-opaque bg-surface px-4 text-[16px] text-label-primary placeholder:text-label-tertiary focus:border-evergreen-700 focus:shadow-[0_0_0_4px_rgba(36,97,74,0.12)] focus:outline-none";
const quiet =
  "inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";
const button =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] bg-evergreen-700 px-6 text-[15.5px] font-semibold text-white transition-colors hover:bg-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 disabled:opacity-60";

const OTHER_WAYS = [
  { title: "See a psychiatrist online", line: "Online psychiatry services, with what each costs and whether it takes insurance.", href: "/tools/online-psychiatry" },
  { title: "Start with your regular doctor", line: "A primary care doctor can prescribe some mental health medications and refer you to a psychiatrist.", href: "/find-support#kind-psychiatry" },
  { title: "Not sure a psychiatrist is the right first step?", line: "What each kind of help does, side by side, or a few questions for a next step.", href: "/find-support#compare-therapy-psychiatry" },
];

function OtherWays({ title = "Other ways to find care" }: { title?: string }) {
  return (
    <section aria-labelledby="other-ways-title">
      <h2 id="other-ways-title" className="hp-heading">
        {title}
      </h2>
      <ul className="mt-4 grid gap-x-12 border-separator lg:grid-cols-3">
        {OTHER_WAYS.map((w) => (
          <li key={w.href} className="border-t border-separator">
            <Link href={w.href} className="group flex min-h-[72px] items-start justify-between gap-4 py-4 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
              <span>
                <span className="hp-subheading block group-hover:text-evergreen-800">{w.title}</span>
                <span className="mt-1 block text-[15px] leading-relaxed text-label-secondary">{w.line}</span>
              </span>
              <ArrowRight aria-hidden className="mt-1 h-5 w-5 shrink-0 text-label-tertiary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700 motion-reduce:transition-none" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function describe(loc: ParsedLocation | null, name: string, specialty: string): string {
  const parts = [name ? `“${name}”` : null, loc?.zip ? `ZIP ${loc.zip}` : null, loc?.city ? loc.city : null, loc?.state ? loc.state : null].filter(Boolean);
  return `${parts.join(", ")}${specialty ? ` · ${specialtyName(specialty)}` : ""}`;
}

export default function PsychiatristDirectory({ urgent }: { urgent: UrgentLines }) {
  const [mode, setMode] = useState<"place" | "name">("place");
  const [place, setPlace] = useState("");
  const [name, setName] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [results, setResults] = useState<Result[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [searched, setSearched] = useState<{ loc: ParsedLocation | null; name: string; specialty: string } | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  // A link can preselect a specialty (/psychiatrists?specialty=child_adolescent).
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("specialty");
    if (s && SPECIALTIES.some((x) => x.id === s)) setSpecialty(s);
  }, []);

  const run = useCallback(async (q: { loc: ParsedLocation | null; name: string; specialty: string }, toPage: number) => {
    setStatus("loading");
    setSearched(q);
    setPage(toPage);
    const filters: Record<string, string> = {};
    if (q.name) filters.q = q.name;
    if (q.loc?.state) filters.state = q.loc.state;
    if (q.loc?.city) filters.city = q.loc.city;
    if (q.loc?.zip) filters.zip = q.loc.zip;
    if (q.specialty) filters.specialization = q.specialty;
    const started = Date.now();
    try {
      const params = new URLSearchParams({ limit: String(PER_PAGE), offset: String((toPage - 1) * PER_PAGE), ...filters });
      const res = await fetch(`/api/providers/search?${params}`);
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || data.error) throw new Error(data?.error ?? `HTTP ${res.status}`);
      const list: Result[] = (data.providers ?? []).map((p: ApiProvider) => ({
        slug: p.slug,
        name: `${p.name?.first ?? ""} ${p.name?.last ?? ""}`.trim(),
        credentials: p.name?.credential ?? "",
        specialties: p.specialties ?? [],
        city: p.business?.practiceAddress?.city ?? "",
        state: p.business?.practiceAddress?.state ?? "",
        phone: p.business?.phone ?? null,
      }));
      // The registry's "Psychiatry" search also returns other specialties in the same board
      // (neurology) and matches mailing addresses: keep psychiatrists practising where asked.
      const shown = list.filter(
        (r) =>
          r.specialties.some((sp) => /psychiatr/i.test(sp.replace(/^Psychiatry & Neurology,\s*/i, ""))) &&
          (!q.loc?.state || r.state.toUpperCase() === q.loc.state) &&
          (!q.loc?.city || r.city.toLowerCase() === q.loc.city.toLowerCase())
      );
      setResults(shown);
      setTotal(shown.length);
      setHasMore(!data.timeout && list.length >= PER_PAGE);
      setStatus("done");
      analytics.trackSearch({ filters, resultsCount: data.totalCount ?? 0, loadTimeMs: Date.now() - started });
    } catch (e) {
      logger.error("Psychiatrist search failed", e);
      setResults([]);
      setTotal(0);
      setStatus("error");
    }
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "name") {
      if (!name.trim()) return setHint("Type a name to search for.");
      setHint(null);
      return run({ loc: null, name: name.trim(), specialty }, 1);
    }
    const loc = parseLocation(place);
    if (!loc) return setHint("Type a city and state (Austin, TX), a state, or a 5-digit ZIP code.");
    setHint(loc.city && !loc.state ? "Tip: add the state (Springfield, IL) to narrow it down." : null);
    if (loc.state) analytics.trackFilterUsage("state", loc.state);
    if (specialty) analytics.trackFilterUsage("specialization", specialty);
    run({ loc, name: "", specialty }, 1);
  };

  const widen = () => {
    if (!searched?.loc?.state) return;
    const loc = { state: searched.loc.state, city: null, zip: null };
    setPlace(searched.loc.state);
    run({ ...searched, loc }, 1);
  };

  const canWiden = Boolean(searched?.loc?.state && (searched.loc.city || searched.loc.zip));

  return (
    <div className="min-h-screen bg-canvas">
      <section className={`${CONTAINER} pb-10 pt-6 sm:pt-8`}>
        <Breadcrumbs trail={[{ label: "Find care", href: "/find-support" }]} current="Psychiatrists" />
        <h1 className="hp-title mt-5 sm:mt-6">Find a psychiatrist</h1>
        <p className="hp-lede mt-4 max-w-[42rem]">Psychiatrists are medical doctors who can diagnose, prescribe medication, and provide ongoing mental health care.</p>

        <form role="search" aria-label="Search the psychiatrist directory" onSubmit={submit} className="mt-8 max-w-[60rem] rounded-[26px] bg-white p-4 shadow-elevated ring-1 ring-separator sm:p-6">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,0.55fr)_auto] md:items-end">
            {mode === "place" ? (
              <div>
                <label htmlFor="place" className="mb-1.5 block text-[14px] font-medium text-label-secondary">
                  Where?
                </label>
                <div className="relative">
                  <MapPin aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-label-tertiary" />
                  <input id="place" type="text" inputMode="text" autoComplete="off" placeholder="City and state, or ZIP code" value={place} onChange={(e) => setPlace(e.target.value)} className={`${field} pl-11`} aria-describedby="search-hint" />
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="name" className="mb-1.5 block text-[14px] font-medium text-label-secondary">
                  Name
                </label>
                <div className="relative">
                  <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-label-tertiary" />
                  <input id="name" type="text" autoComplete="off" placeholder="First and last name" value={name} onChange={(e) => setName(e.target.value)} className={`${field} pl-11`} aria-describedby="search-hint" />
                </div>
              </div>
            )}
            <div>
              <label htmlFor="specialty" className="mb-1.5 block text-[14px] font-medium text-label-secondary">
                Specialty <span className="font-normal text-label-tertiary">(optional)</span>
              </label>
              <select id="specialty" value={specialty} onChange={(e) => setSpecialty(e.target.value)} className={field}>
                <option value="">Any</option>
                {SPECIALTIES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={status === "loading"} className={button}>
              <Search aria-hidden className="h-4 w-4" />
              {status === "loading" ? "Searching…" : "Search"}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
            <p id="search-hint" className="text-[14px] text-label-secondary" aria-live="polite">
              {hint ?? "From the national provider registry (NPPES). It lists names, specialties and practice addresses, not availability, insurance or telehealth."}
            </p>
            <button
              type="button"
              onClick={() => {
                setMode(mode === "place" ? "name" : "place");
                setHint(null);
              }}
              className="inline-flex min-h-[44px] items-center text-[14px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700"
            >
              {mode === "place" ? "Search by name instead" : "Search by place instead"}
            </button>
          </div>
        </form>
      </section>

      <div className={`${CONTAINER} pb-24`}>
        <div aria-live="polite" className="sr-only">
          {status === "loading" ? "Searching the registry" : status === "done" ? `${total} psychiatrists found` : status === "error" ? "The search didn't work" : ""}
        </div>

        {status === "idle" && (
          <>
            <UrgentLine lines={urgent} lead="" />
            <div className="mt-12">
              <OtherWays />
            </div>
          </>
        )}

        {status === "loading" && (
          <div aria-busy="true">
            <p className="text-[15px] text-label-secondary">Searching the registry…</p>
            <ul className="mt-4 space-y-3">
              {Array.from({ length: 4 }, (_, i) => (
                <li key={i}>
                  <ProviderSkeleton />
                </li>
              ))}
            </ul>
          </div>
        )}

        {status === "error" && (
          <div>
            <h2 className="hp-heading">The registry didn&rsquo;t respond</h2>
            <p className="mt-2 max-w-[40rem] text-[16px] leading-relaxed text-label-secondary">Results come straight from the national provider registry, which didn&rsquo;t answer just now. Try again in a moment.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={() => searched && run(searched, page)} className={button}>
                <RefreshCw aria-hidden className="h-4 w-4" /> Try again
              </button>
            </div>
            <div className="mt-8">
              <UrgentLine lines={urgent} lead="" />
            </div>
            <div className="mt-12">
              <OtherWays />
            </div>
          </div>
        )}

        {status === "done" && results.length === 0 && hasMore && searched && (
          <div>
            <h2 className="hp-heading">None on this page practise in {describe(searched.loc, searched.name, searched.specialty)}</h2>
            <p className="mt-2 text-[16px] text-label-secondary">The registry also matched other addresses or specialties. The next page may have more.</p>
            <button type="button" onClick={() => run(searched, page + 1)} className={`${button} mt-4`}>
              Next page <ArrowRight aria-hidden className="h-4 w-4" />
            </button>
          </div>
        )}

        {status === "done" && results.length === 0 && !hasMore && (
          <div>
            <h2 className="hp-heading">No psychiatrists found{searched ? ` for ${describe(searched.loc, searched.name, searched.specialty)}` : ""}</h2>
            <ul className="mt-3 max-w-[42rem] space-y-1.5 text-[16px] leading-relaxed text-label-secondary">
              {canWiden && <li>Search the whole state instead of a city or ZIP code.</li>}
              <li>Check the spelling of the city, or try a nearby one.</li>
              {searched?.specialty && <li>Search without a specialty: many psychiatrists don&rsquo;t register one.</li>}
              <li>Psychiatrists who see patients online may be licensed in your state but listed elsewhere.</li>
            </ul>
            <div className="mt-5 flex flex-wrap gap-3">
              {canWiden && (
                <button type="button" onClick={widen} className={button}>
                  <MapPin aria-hidden className="h-4 w-4" /> Search all of {searched?.loc?.state}
                </button>
              )}
            </div>
            <div className="mt-8">
              <UrgentLine lines={urgent} lead="" />
            </div>
            <div className="mt-12">
              <OtherWays />
            </div>
          </div>
        )}

        {status === "done" && results.length > 0 && (
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2 className="hp-heading">
                Psychiatrists{searched ? <span className="text-label-secondary"> · {describe(searched.loc, searched.name, searched.specialty)}</span> : null}
              </h2>
              <p className="text-[14px] text-label-tertiary">
                {page > 1 ? `Page ${page}: ` : ""}
                {total} shown{hasMore ? ", more on the next page" : ""}
              </p>
            </div>
            <p className="mt-2 max-w-[48rem] text-[14px] leading-relaxed text-label-tertiary">In the order the registry returns them, practising in the place you searched. Ask each practice whether they take new patients, which insurance they accept and whether they offer telehealth.</p>
            <ul className="mt-5 space-y-3">
              {results.map((r) => (
                <li key={r.slug}>
                  <ProviderResult
                    provider={r}
                    layout="list"
                    specialtyLabel={specialtyName}
                    onCall={() => analytics.trackContact(r.slug, "phone")}
                    onOpen={() => analytics.trackProfileView(r.slug)}
                  />
                </li>
              ))}
            </ul>
            {(page > 1 || hasMore) && searched && (
              <nav aria-label="Pages of results" className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button type="button" disabled={page === 1} onClick={() => run(searched, page - 1)} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface px-4 text-[15px] font-medium text-label-primary ring-1 ring-separator-opaque hover:ring-label-tertiary disabled:opacity-40">
                  <ArrowLeft aria-hidden className="h-4 w-4" /> Previous
                </button>
                <button type="button" disabled={!hasMore} onClick={() => run(searched, page + 1)} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface px-4 text-[15px] font-medium text-label-primary ring-1 ring-separator-opaque hover:ring-label-tertiary disabled:opacity-40">
                  Next <ArrowRight aria-hidden className="h-4 w-4" />
                </button>
              </nav>
            )}
            <div className="mt-12 flex flex-wrap gap-x-6 border-t border-separator pt-6">
              {canWiden && (
                <button type="button" onClick={widen} className={quiet}>
                  Search all of {searched?.loc?.state}
                </button>
              )}
              <Link href="/tools/online-psychiatry" className={quiet}>
                Online psychiatry
              </Link>
              <Link href="/find-support" className={quiet}>
                Other ways to find care
              </Link>
            </div>
            <div className="mt-8">
              <UrgentLine lines={urgent} lead="" />
            </div>
          </div>
        )}

        {/* Find care leads on: what a psychiatrist may talk through, and support between appointments. */}
        <div className="mt-16 sm:mt-24">
          <JourneyNext
            title="Before and after the appointment"
            steps={[
              { stage: "learning", title: "Medication or therapy?", line: "What each one does, and what guidelines say for common conditions.", href: "/learn/therapy-vs-medication" },
              { stage: "treatment", title: "Medications, explained", line: "How each one works, what to expect and its warnings.", href: "/treatments/medications" },
              { stage: "resources", title: BETWEEN_ROUTE.title, line: BETWEEN_ROUTE.line, href: BETWEEN_ROUTE.href },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
