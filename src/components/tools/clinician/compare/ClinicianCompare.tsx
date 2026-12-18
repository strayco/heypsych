/**
 * A head-to-head between two or three practice products: each product's
 * record side by side (price at a chosen headcount from the cost engine, who
 * each suits, every need where the records differ), then each one's
 * compliance and links. The written comparison behind the page
 * (data/tools-v4/comparisons) picked winners ("comes out ahead"), repeated the
 * table and quoted its own prices, which disagreed with the cost engine, so
 * only its pairing and related comparisons are used.
 */

import Link from "next/link";
import type { Outbound } from "@/lib/commercial/outbound";
import { PairList } from "@/components/care/Pairs";
import { GetItLinks } from "@/components/commercial/GetItLinks";
import type { PublicConsensus } from "@/domains/consensus/public";
import { ConsensusBadge } from "@/components/tools/clinician/consensus/ConsensusScore";
import { CompareTable } from "@/components/catalog/CompareTable";
import type { CompareFacts, NeedDef } from "@/domains/landscape/compare-core";

export interface CompareProduct {
  slug: string;
  name: string;
  profileHref: string | null;
  baa: "yes" | "no" | "unknown" | "na";
  suits: { label: string; note: string } | null;
  visit: Outbound | null;
  /** Approved HeyPsych Consensus Score, if one is published. */
  consensus?: PublicConsensus | null;
}

const BAA = { yes: "Signs a BAA", no: "No BAA", unknown: "BAA not stated", na: null } as const;

export function ClinicianCompare({
  products,
  back,
  related,
  facts,
  needs,
  maxClinicians,
}: {
  products: CompareProduct[];
  back: { label: string; href: string };
  related: { slug: string; label: string }[];
  /** Each product's record, for the side-by-side that leads with differences. */
  facts: CompareFacts[];
  needs: NeedDef[];
  maxClinicians: number;
}) {
  const cols = products.length === 3 ? "lg:grid-cols-3" : "sm:grid-cols-2";
  const title = products.map((p) => p.name).join(" vs ");

  return (
    <div className="bg-canvas min-h-screen">
      <header className="relative isolate overflow-hidden">
        <div className="mx-auto max-w-[1320px] px-5 pb-10 pt-8 sm:px-8 sm:pb-12 sm:pt-12">
          <Link href={back.href} className="inline-flex min-h-[32px] items-center gap-1.5 text-[14px] font-medium text-evergreen-700 hover:underline">
            <span aria-hidden="true">←</span> {back.label}
          </Link>
          <h1 className="hp-title mt-5 text-[40px] sm:text-[54px] lg:text-[62px]">{title}</h1>
          <p className="mt-4 max-w-[46rem] text-[17px] leading-relaxed text-label-secondary">
            Side by side from each product’s record, priced for your practice size by the same engine as Practice Architect. No vendor pays to appear.
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-5 pb-24 sm:px-8">
        {facts.length >= 2 && <CompareTable products={facts} needs={needs} maxClinicians={maxClinicians} />}

        <section aria-labelledby="each-title" className="mt-16">
          <h2 id="each-title" className="hp-heading">
            Each one
          </h2>
          <div className={`mt-6 grid gap-4 ${cols}`}>
            {products.map((p) => (
              <section key={p.slug} aria-labelledby={`p-${p.slug}`} className="flex flex-col rounded-[24px] bg-white p-6 ring-1 ring-separator">
                <h3 id={`p-${p.slug}`} className="text-label-primary text-[19px] leading-tight font-semibold">
                  {p.name}
                </h3>
                {BAA[p.baa] && <p className="text-label-tertiary mt-3 text-[13px]">{BAA[p.baa]}</p>}
                {p.consensus && (
                  <p className="mt-3">
                    <ConsensusBadge consensus={p.consensus} name={p.name} />
                    {p.profileHref && (
                      <Link href={`${p.profileHref}#reviews`} className="text-label-tertiary hover:text-label-primary ml-2 text-[13px] underline">
                        What reviewers say
                      </Link>
                    )}
                  </p>
                )}
                <div className="mt-auto pt-5">
                  <GetItLinks slug={p.slug} name={p.name} primary={p.visit} source="clinician-compare" />
                  <div className="mt-3 flex gap-4 text-[14px]">
                    {p.profileHref && (
                      <Link href={p.profileHref} className="inline-flex min-h-[44px] items-center font-medium text-evergreen-700 hover:underline">
                        Full profile →
                      </Link>
                    )}
                    <Link href={`/tools/alternatives/${p.slug}`} className="text-label-tertiary hover:text-label-primary inline-flex min-h-[44px] items-center">
                      Alternatives
                    </Link>
                  </div>
                </div>
              </section>
            ))}
          </div>
        </section>

        <nav aria-labelledby="more-comparisons-title" className="mt-16">
          <h2 id="more-comparisons-title" className="hp-heading text-[24px] sm:text-[28px]">
            More comparisons
          </h2>
          <div className="mt-4">
            <PairList pairs={related.map((r) => ({ href: `/tools/compare/${r.slug}`, label: r.label }))} />
          </div>
          <Link
            href={`/tools/compare?tools=${products.map((p) => p.slug).join(",")}`}
            className="mt-4 inline-flex min-h-[40px] items-center text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700"
          >
            Compare different products →
          </Link>
        </nav>
      </div>
    </div>
  );
}
