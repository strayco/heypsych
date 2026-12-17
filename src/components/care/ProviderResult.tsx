"use client";

/**
 * One psychiatrist in the directory, from the national provider registry
 * (NPPES): name, credentials, specialties, city and phone. Only what the
 * registry holds is shown; availability, insurance and telehealth are not in
 * it, so they are never implied. Calling and opening the profile report the
 * same analytics events the directory always has.
 */

import Link from "next/link";
import { ArrowRight, MapPin, Phone } from "lucide-react";

export interface ProviderResultData {
  slug: string;
  name: string;
  credentials: string;
  specialties: string[];
  city: string;
  state: string;
  phone: string | null;
}

/** The registry writes names and cities in capitals; set them in ordinary case for reading. */
function readable(text: string): string {
  if (!text || text !== text.toUpperCase()) return text;
  return text.toLowerCase().replace(/(^|[\s\-'’(])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
}

/** "GREGORY AAEN, M.D." → "Gregory Aaen, M.D.": the name in ordinary case, credentials after the comma as written. */
function readableName(text: string): string {
  const i = text.indexOf(",");
  return i < 0 ? readable(text) : readable(text.slice(0, i)) + text.slice(i);
}

function initials(name: string): string {
  const parts = name.replace(/,.*$/, "").split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

export function ProviderResult({
  provider,
  layout,
  specialtyLabel,
  onCall,
  onOpen,
}: {
  provider: ProviderResultData;
  layout: "grid" | "list";
  specialtyLabel: (key: string) => string;
  onCall: () => void;
  onOpen: () => void;
}) {
  const specialties = [...new Set(provider.specialties.map(specialtyLabel))];
  const name = readableName(provider.name);
  const where = [readable(provider.city), provider.state].filter(Boolean).join(", ");
  const list = layout === "list";
  return (
    <article className={`group relative flex h-full rounded-[22px] bg-white ring-1 ring-separator transition-shadow hover:shadow-elevated ${list ? "flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5" : "flex-col p-5"}`}>
      <div className={`flex min-w-0 items-start gap-3.5 ${list ? "flex-1" : ""}`}>
        <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-terracotta-100 text-[16px] font-semibold text-terracotta-700">
          {initials(name)}
        </span>
        <div className="min-w-0">
          <h3 className="text-[17px] font-semibold leading-snug text-label-primary">
            <Link
              href={`/psychiatrists/${provider.slug}`}
              onClick={onOpen}
              className="after:absolute after:inset-0 after:rounded-[22px] after:content-[''] group-hover:text-evergreen-800 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-accent"
            >
              {name || "Name not listed"}
            </Link>
          </h3>
          {provider.credentials && <p className="text-[14px] text-label-secondary">{provider.credentials}</p>}
          {specialties.length > 0 && <p className="mt-1.5 text-[13.5px] leading-snug text-label-secondary">{specialties.join(" · ")}</p>}
          {where && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[13.5px] text-label-tertiary">
              <MapPin aria-hidden className="h-3.5 w-3.5 shrink-0" />
              {where}
            </p>
          )}
        </div>
      </div>
      <div className={`relative z-10 flex flex-wrap items-center gap-2 ${list ? "sm:shrink-0" : "mt-auto pt-4"}`}>
        {provider.phone && (
          <a
            href={`tel:${provider.phone}`}
            onClick={onCall}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-surface px-3.5 text-[14px] font-medium text-label-primary ring-1 ring-separator-opaque hover:ring-label-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Phone aria-hidden className="h-3.5 w-3.5" />
            {provider.phone}
            <span className="sr-only"> (call {name})</span>
          </a>
        )}
        <span aria-hidden className="inline-flex min-h-[40px] items-center gap-1 px-1 text-[14px] font-medium text-evergreen-700">
          Profile <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </article>
  );
}

export function ProviderSkeleton() {
  return (
    <div aria-hidden className="flex h-full flex-col rounded-[22px] bg-white p-5 ring-1 ring-separator">
      <div className="flex items-start gap-3.5">
        <span className="h-12 w-12 shrink-0 animate-pulse rounded-[14px] bg-fill-tertiary" />
        <div className="flex-1 space-y-2 pt-1">
          <span className="block h-4 w-2/3 animate-pulse rounded bg-fill-tertiary" />
          <span className="block h-3 w-1/3 animate-pulse rounded bg-fill-quaternary" />
          <span className="block h-3 w-1/2 animate-pulse rounded bg-fill-quaternary" />
        </div>
      </div>
      <span className="mt-5 block h-9 w-32 animate-pulse rounded-full bg-fill-quaternary" />
    </div>
  );
}
