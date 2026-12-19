/**
 * The parts of the treatment hubs: the kinds of treatment as one composed
 * view (the /treatments hub), the groups inside one kind (the kind hubs),
 * the way into comparing two treatments, and the full A–Z. Server-rendered;
 * every link is in the HTML.
 */

import Link from "next/link";
import { ArrowLeftRight, ArrowRight } from "lucide-react";
import { Illustration } from "@/components/illustrations/Illustration";
import { ILLUSTRATIONS, type IllustrationId } from "@/lib/illustrations/registry";
import { AZIndex } from "@/components/directory/AZIndex";
import type { GroupMember, KindGroup } from "@/domains/visual/treatment-groups";

const bare = (name: string) => name.replace(/\s*\([^()]*\)\s*$/, "");

function MemberLinks({ members, max = 99 }: { members: GroupMember[]; max?: number }) {
  // Two records can share a name without their brand ("Nalmefene"); those keep it.
  const seen = new Map<string, number>();
  for (const m of members) seen.set(bare(m.name), (seen.get(bare(m.name)) ?? 0) + 1);
  return (
    <ul className="flex flex-wrap gap-x-1.5 gap-y-1 text-[15px] leading-relaxed">
      {members.slice(0, max).map((m, i, all) => (
        <li key={m.slug}>
          <Link href={`/treatments/${m.slug}`} className="text-label-primary underline decoration-separator-opaque underline-offset-4 hover:text-evergreen-800 hover:decoration-evergreen-700">
            {(seen.get(bare(m.name)) ?? 0) > 1 ? m.name : bare(m.name)}
          </Link>
          {i < all.length - 1 && <span aria-hidden className="text-label-quaternary"> ·</span>}
        </li>
      ))}
    </ul>
  );
}

export interface KindTile {
  id: string;
  title: string;
  href: string;
  count: number;
  noun: string;
  description: string;
  art: IllustrationId | null;
  /** Medications: families with counts. */
  families?: { id: string; label: string; count: number }[];
  examples?: GroupMember[];
  /** Complementary: its two hubs. */
  links?: { label: string; href: string; count: number }[];
}

function Art({ id, className }: { id: IllustrationId; className: string }) {
  const a = ILLUSTRATIONS[id];
  return (
    <div aria-hidden className={`relative overflow-hidden ${className}`} style={{ backgroundColor: a.ground, ["--focus" as string]: a.focus }}>
      <Illustration id={id} className="h-full w-full object-cover [object-position:var(--focus)]" sizes="(min-width: 1024px) 600px, 100vw" />
    </div>
  );
}

/**
 * The kinds of treatment as a few calm rows: what each kind is, in one line,
 * and the way into it (a medicine's families, a few examples of the rest).
 * Each kind keeps its own picture, small, for recognition; the complete list
 * of every kind lives on its own hub.
 */
export function KindRows({ tiles }: { tiles: KindTile[] }) {
  return (
    <section aria-labelledby="kinds" className="mx-auto max-w-[1320px] px-5 pt-14 sm:px-8 sm:pt-16">
      <h2 id="kinds" className="hp-heading">
        Kinds of treatment
      </h2>
      <ul className="mt-6 border-t border-separator">
        {tiles.map((k) => (
          <li key={k.id} className="border-b border-separator">
            <div className="grid gap-x-8 gap-y-3 py-6 sm:grid-cols-[7rem_minmax(0,1fr)] lg:grid-cols-[8.5rem_minmax(0,1fr)_minmax(0,1.35fr)] lg:items-start lg:gap-x-12">
              {k.art ? <Art id={k.art} className="hidden aspect-[4/3] rounded-[16px] sm:block" /> : <div aria-hidden className="hidden sm:block" />}
              <div className="min-w-0">
                <h3 className="font-display text-[26px] font-semibold leading-tight text-label-primary">
                  <Link href={k.href} className="hover:text-evergreen-800">
                    {k.title}
                  </Link>
                </h3>
                <p className="mt-1.5 max-w-[34rem] text-[15.5px] leading-relaxed text-label-secondary">{k.description}</p>
              </div>
              <div className="min-w-0 sm:col-start-2 lg:col-start-3">
                {/* The ways in (families, examples) from a tablet up; on a phone the kind's own hub lists them all. */}
                <div className="hidden sm:block">
                {k.families && (
                  <ul className="flex flex-wrap gap-x-1.5 gap-y-1 text-[15px] leading-relaxed">
                    {k.families.map((f, i, all) => (
                      <li key={f.id}>
                        <Link href={`${k.href}#family-${f.id}`} className="text-label-primary underline decoration-separator-opaque underline-offset-4 hover:text-evergreen-800 hover:decoration-evergreen-700">
                          {f.label}
                        </Link>
                        {i < all.length - 1 && <span aria-hidden className="text-label-quaternary"> ·</span>}
                      </li>
                    ))}
                  </ul>
                )}
                {k.examples && k.examples.length > 0 && <MemberLinks members={k.examples} />}
                {k.links && (
                  <ul className="flex flex-wrap gap-x-5 gap-y-1">
                    {k.links.map((l) => (
                      <li key={l.href}>
                        <Link href={l.href} className="text-[15px] text-label-primary underline decoration-separator-opaque underline-offset-4 hover:text-evergreen-800 hover:decoration-evergreen-700">
                          {l.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                </div>
                <Link href={k.href} className="group inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-evergreen-700 hover:text-evergreen-900 sm:mt-2">
                  {k.id === "investigational" ? "All treatments in research" : `All ${k.noun}`} <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The groups inside one kind, each with its members; long groups show the first few and open in place. */
export function GroupsView({ title, groups }: { title: string; groups: KindGroup[] }) {
  if (groups.length === 0) return null;
  return (
    <section aria-labelledby="groups" className="mx-auto max-w-[1320px] px-5 pt-12 sm:px-8 sm:pt-16">
      <h2 id="groups" className="hp-heading">
        {title}
      </h2>
      <div className="mt-6 grid gap-x-12 gap-y-10 md:grid-cols-2">
        {groups.map((g) => (
          <section key={g.id} id={`family-${g.id}`} aria-labelledby={`family-${g.id}-title`} className="scroll-mt-24 border-t border-separator pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h3 id={`family-${g.id}-title`} data-heading="sans" className="hp-subheading">
                {g.label}
              </h3>
              <span className="hp-figures text-[14px] text-label-tertiary">{g.members.length}</span>
            </div>
            {g.description && <p className="mt-1 text-[15px] leading-relaxed text-label-secondary">{g.description}</p>}
            <div className="mt-3">
              <MemberLinks members={g.members} max={12} />
              {g.members.length > 12 && (
                <details className="group mt-2">
                  <summary className="inline-flex min-h-10 cursor-pointer list-none items-center text-[15px] font-medium text-evergreen-700 [&::-webkit-details-marker]:hidden">
                    <span className="group-open:hidden">All {g.members.length}</span>
                    <span className="hidden group-open:inline">Fewer</span>
                  </summary>
                  <div className="mt-1">
                    <MemberLinks members={g.members.slice(12)} />
                  </div>
                </details>
              )}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}

/** The way into comparing two treatments, with a few comparisons to start from. */
export function CompareBand({ starts }: { starts: { href: string; label: string }[] }) {
  return (
    <section aria-labelledby="compare-two" className="mx-auto max-w-[1320px] px-5 pt-14 sm:px-8 sm:pt-16">
      <div className="grid gap-6 rounded-[28px] bg-sky-50 px-6 py-7 ring-1 ring-sky-100 sm:px-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <div>
          <h2 id="compare-two" className="hp-heading flex items-center gap-3">
            <ArrowLeftRight aria-hidden className="h-6 w-6 shrink-0 text-sky-700" /> Compare two treatments
          </h2>
          <p className="mt-2 max-w-[40rem] text-[16px] leading-relaxed text-label-secondary">What each is used for, how soon it tends to help, common side effects and notable risks, side by side. No scores and no winner.</p>
          {starts.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1">
              {starts.map((s) => (
                <li key={s.href}>
                  <Link href={s.href} className="inline-flex min-h-10 items-center text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                    {s.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Link href="/treatments/compare" className="inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-full bg-evergreen-800 px-6 text-[15.5px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 md:self-center">
          Compare treatments <ArrowRight aria-hidden className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

/** Every treatment, A–Z, last: for completeness and crawling. */
export function AllAZ({ title, items }: { title: string; items: { href: string; title: string }[] }) {
  return (
    <section aria-labelledby="az-title" className="mx-auto max-w-[1320px] px-5 pb-20 pt-14 sm:px-8 sm:pt-16">
      <h2 id="az-title" className="hp-heading">
        {title}
      </h2>
      <div className="mt-5">
        <AZIndex items={items} mode={items.length > 200 ? "single" : "all"} label={title} />
      </div>
    </section>
  );
}
