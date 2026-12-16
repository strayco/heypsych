"use client";

/**
 * A paid placement. Always labelled "Sponsored" in readable type, set on its
 * own ground apart from our picks, and explained in one line. It never sits
 * inside a list of picks.
 */

import Link from "next/link";
import type { SponsoredPlacement } from "@/lib/commercial/placements";
import { trackToolsFeaturedPartnerCTA } from "@/lib/analytics/product-events";
import { ProductMonogram } from "@/components/catalog/ProductChip";

export function SponsoredCard({ placement, source }: { placement: SponsoredPlacement; source: string }) {
  return (
    <aside aria-label={`Sponsored: ${placement.name}`} className="rounded-[22px] bg-ivory px-5 py-4 ring-1 ring-separator sm:px-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="rounded-full bg-caution-100 px-2.5 py-0.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-caution-800">Sponsored</p>
        <p className="text-[12.5px] text-label-secondary">
          Not one of our picks.{" "}
          <Link href="/about/sponsorship-policy" className="underline decoration-separator-opaque underline-offset-2 hover:text-label-primary">
            How sponsorship works
          </Link>
        </p>
      </div>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <ProductMonogram slug={placement.slug} name={placement.name} size={40} />
          <div className="min-w-0">
            <p className="text-[16.5px] font-semibold leading-tight text-label-primary">{placement.name}</p>
            {(placement.offer || placement.summary) && <p className="mt-0.5 text-[14px] leading-snug text-label-secondary">{placement.offer ?? placement.summary}</p>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <Link href={placement.profileHref} className="inline-flex min-h-[40px] items-center text-[14px] font-medium text-label-secondary underline decoration-separator-opaque underline-offset-4 hover:text-label-primary">
            Our profile
          </Link>
          <a
            href={placement.href}
            target="_blank"
            rel="noopener nofollow sponsored"
            onClick={() => trackToolsFeaturedPartnerCTA(`${source}:${placement.campaignId}`)}
            className="inline-flex min-h-[40px] items-center rounded-full bg-white px-4 text-[14px] font-medium text-label-primary ring-1 ring-separator-opaque hover:ring-label-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            Visit {placement.name} <span aria-hidden="true" className="ml-1">↗</span>
          </a>
        </div>
      </div>
    </aside>
  );
}
