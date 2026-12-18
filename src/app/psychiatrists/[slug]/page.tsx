/**
 * A psychiatrist's profile: the facts the national provider registry (NPPES)
 * holds, read on the server (../_lib/registry.ts), and a plain note that
 * availability, insurance and telehealth are not in it and must be confirmed
 * with the practice. Nothing else is shown or implied.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ArrowUpRight, MapPin, Phone } from "lucide-react";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { UrgentLine } from "@/components/care/UrgentHelp";
import { loadUrgentLines } from "@/components/care/urgent";
import { CONTAINER } from "@/components/care/tones";
import { lookupPsychiatrist } from "../_lib/registry";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const found = await lookupPsychiatrist(slug);
  const canonical = `/psychiatrists/${slug}`;
  if (found.status !== "found") return { title: "Psychiatrist", alternates: { canonical }, robots: { index: false, follow: true } };
  const p = found.psychiatrist;
  const where = p.practice ? ` in ${p.practice.city}, ${p.practice.state}` : "";
  return {
    title: `${p.name}${p.credential ? `, ${p.credential}` : ""}: psychiatrist${where}`,
    description: `Registry details for ${p.name}: specialty, practice location and phone. Confirm availability, insurance and telehealth with the practice.`,
    alternates: { canonical },
  };
}

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

const quiet = "inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700";

export default async function PsychiatristPage({ params }: Props) {
  const { slug } = await params;
  const [found, urgent] = await Promise.all([lookupPsychiatrist(slug), loadUrgentLines()]);
  if (found.status === "not-found") notFound();

  const trail = [
    { label: "Find care", href: "/find-support" },
    { label: "Psychiatrists", href: "/psychiatrists" },
  ];

  if (found.status === "unavailable") {
    return (
      <div className="min-h-screen bg-canvas">
        <div className={`${CONTAINER} pb-24 pt-6 sm:pt-8`}>
          <Breadcrumbs trail={trail} />
          <h1 className="hp-title mt-6">The registry didn&rsquo;t respond</h1>
          <p className="hp-lede mt-4 max-w-[40rem]">This profile comes straight from the national provider registry, which didn&rsquo;t answer just now. Try again in a moment.</p>
          <div className="mt-6 flex flex-wrap gap-x-6">
            <Link href={`/psychiatrists/${slug}`} className={quiet}>
              Try again
            </Link>
            <Link href="/tools/online-psychiatry" className={quiet}>
              Online psychiatry
            </Link>
            <Link href="/find-support" className={quiet}>
              Other ways to find care
            </Link>
          </div>
          <div className="mt-10">
            <UrgentLine lines={urgent} lead="" />
          </div>
        </div>
      </div>
    );
  }

  const p = found.psychiatrist;
  return (
    <div className="min-h-screen bg-canvas">
      <div className={`${CONTAINER} pb-24 pt-6 sm:pt-8`}>
        <Breadcrumbs trail={trail} current={p.name} />

        <header className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-start gap-4 sm:gap-5">
            <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[18px] bg-terracotta-100 text-[22px] font-semibold text-terracotta-700 sm:h-20 sm:w-20 sm:text-[26px]">
              {initials(p.name)}
            </span>
            <div className="min-w-0">
              <h1 className="hp-title">{p.name}</h1>
              <p className="mt-2 text-[16px] text-label-secondary">
                {p.credential ?? "No credential listed in the registry"}
                {p.specialties[0] ? ` · ${p.specialties[0]}` : ""}
              </p>
              {p.practice && (
                <p className="mt-1.5 flex items-center gap-1.5 text-[15.5px] text-label-secondary">
                  <MapPin aria-hidden className="h-4 w-4 shrink-0 text-label-tertiary" />
                  {p.practice.city}, {p.practice.state}
                </p>
              )}
            </div>
          </div>
          {p.phone && (
            <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} className="inline-flex min-h-[48px] w-fit items-center gap-2 rounded-full bg-evergreen-700 px-5 text-[16px] font-semibold text-white hover:bg-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
              <Phone aria-hidden className="h-4 w-4" /> Call {p.phone}
            </a>
          )}
        </header>

        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-14">
          <section aria-labelledby="registry-title">
            <h2 id="registry-title" className="hp-heading">
              From the national provider registry
            </h2>
            <dl className="mt-5 divide-y divide-separator border-y border-separator text-[16px]">
              {p.specialties.length > 0 && (
                <div className="grid gap-1 py-3.5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6">
                  <dt className="text-label-tertiary">{p.specialties.length > 1 ? "Specialties listed" : "Specialty listed"}</dt>
                  <dd className="text-label-primary">{p.specialties.join(" · ")}</dd>
                </div>
              )}
              {p.practice && (
                <div className="grid gap-1 py-3.5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6">
                  <dt className="text-label-tertiary">Practice address</dt>
                  <dd className="text-label-primary">
                    {p.practice.street && (
                      <>
                        {p.practice.street}
                        <br />
                      </>
                    )}
                    {p.practice.city}, {p.practice.state} {p.practice.zip}
                  </dd>
                </div>
              )}
              {p.phone && (
                <div className="grid gap-1 py-3.5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6">
                  <dt className="text-label-tertiary">Phone</dt>
                  <dd className="text-label-primary">{p.phone}</dd>
                </div>
              )}
              <div className="grid gap-1 py-3.5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6">
                <dt className="text-label-tertiary">NPI</dt>
                <dd className="hp-figures text-label-primary">{p.npi}</dd>
              </div>
              {p.licenses.length > 0 && (
                <div className="grid gap-1 py-3.5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6">
                  <dt className="text-label-tertiary">{p.licenses.length > 1 ? "Licenses" : "License"}</dt>
                  <dd className="text-label-primary">{p.licenses.map((l) => `${l.state} ${l.number}`).join(" · ")}</dd>
                </div>
              )}
              {p.since && (
                <div className="grid gap-1 py-3.5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-6">
                  <dt className="text-label-tertiary">In the registry since</dt>
                  <dd className="hp-figures text-label-primary">{p.since}</dd>
                </div>
              )}
            </dl>
            <p className="mt-3 text-[13.5px] leading-relaxed text-label-tertiary">
              Specialties are what the provider registered, not board certifications. You can confirm a license with the state medical board.{" "}
              <a href={`https://npiregistry.cms.hhs.gov/provider-view/${p.npi}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-label-secondary">
                This record in the NPPES registry
                <ArrowUpRight aria-hidden className="ml-0.5 inline h-3.5 w-3.5" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </p>
          </section>

          <aside aria-labelledby="before-title" className="h-fit rounded-[24px] bg-ivory p-6 sm:p-7">
            <h2 id="before-title" data-heading="sans" className="hp-subheading">
              Not in the registry: ask the practice
            </h2>
            <ul className="mt-3 space-y-2 text-[16px] leading-relaxed text-label-primary">
              <li>Whether they are taking new patients, and how long the wait is</li>
              <li>Which insurance they take, or what a visit costs</li>
              <li>Whether they see patients by video (telehealth)</li>
              <li>Which ages and conditions they treat</li>
            </ul>
            <p className="mt-4 text-[14px] leading-relaxed text-label-secondary">HeyPsych has not checked any of these for {p.name}.</p>
          </aside>
        </div>

        <nav aria-label="Other ways to find care" className="mt-14 flex flex-wrap gap-x-6 border-t border-separator pt-6">
          <Link href="/psychiatrists" className={quiet}>
            Search again
          </Link>
          <Link href="/tools/online-psychiatry" className={quiet}>
            Online psychiatry <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
          <Link href="/find-support#who-does-what" className={quiet}>
            Who does what <ArrowRight aria-hidden className="h-4 w-4" />
          </Link>
        </nav>

        <div className="mt-8">
          <UrgentLine lines={urgent} lead="" />
        </div>
        <p className="mt-10 max-w-3xl text-[13px] leading-relaxed text-label-tertiary">Educational information, not a recommendation of this or any psychiatrist.</p>
      </div>
    </div>
  );
}
