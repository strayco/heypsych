"use client";

/**
 * A psychiatrist's directory profile, from the national provider registry
 * (NPPES) and anything added to the record. Only what the record holds is
 * shown: sections without data are left out rather than shown empty, and
 * availability, insurance and telehealth are never implied when the record
 * doesn't say.
 */

import React, { use, useState } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, ExternalLink, Globe, GraduationCap, Linkedin, MapPin, Phone, Share2 } from "lucide-react";
import { useProvider } from "@/lib/hooks/use-entities";
import { ParsedContent } from "@/components/ui/parsed-content";

interface ProviderDetailPageProps {
  params: Promise<{
    slug: string;
  }>;
}

const SPECIALTY_NAMES: Record<string, string> = {
  depression: "Depression",
  anxiety: "Anxiety Disorders",
  adhd: "ADHD",
  bipolar: "Bipolar Disorder",
  trauma: "Trauma/PTSD",
  addiction: "Addiction Psychiatry",
  eating_disorders: "Eating Disorders",
  psychotic_disorders: "Psychotic Disorders",
  child_adolescent: "Child/Adolescent Psychiatry",
  geriatric: "Geriatric Psychiatry",
  forensic: "Forensic Psychiatry",
};

function specialtyName(specialty: string): string {
  return SPECIALTY_NAMES[specialty] || (specialty.charAt(0).toUpperCase() + specialty.slice(1).replace(/_/g, " ")).replace(/^Psychiatry & Neurology, /, "");
}

/** The registry writes names and places in capitals; set them in ordinary case for reading. */
function readable(text: string | null | undefined): string {
  if (!text) return "";
  if (text !== text.toUpperCase()) return text;
  return text.toLowerCase().replace(/(^|[\s\-'’(,])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
}

/** "GREGORY AAEN, M.D." → "Gregory Aaen, M.D.": the name in ordinary case, credentials as written. */
function readableName(text: string | null | undefined): string {
  if (!text) return "";
  const i = text.indexOf(",");
  return i < 0 ? readable(text) : readable(text.slice(0, i)) + text.slice(i);
}

function initials(name: string): string {
  const parts = name.replace(/,.*$/, "").split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

function Section({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-[24px] bg-white p-6 ring-1 ring-separator sm:p-7">
      <h2 className="hp-heading flex items-center gap-2.5 text-[24px]">
        {icon}
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

const pill = "inline-flex rounded-full bg-terracotta-50 px-3.5 py-1.5 text-[14px] text-label-primary";
const action =
  "inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-[15px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2";

export default function ProviderDetailPage({ params }: ProviderDetailPageProps) {
  // Unwrap the params Promise using React.use()
  const { slug } = use(params);

  const { data: provider, isLoading, error } = useProvider(slug);
  const [copied, setCopied] = useState(false);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-canvas" aria-busy="true">
        <div className="mx-auto max-w-[1320px] px-5 pb-24 pt-8 sm:px-8 sm:pt-12">
          <span className="block h-4 w-40 animate-pulse rounded bg-fill-tertiary" />
          <div className="mt-8 flex items-center gap-4">
            <span className="h-16 w-16 animate-pulse rounded-[18px] bg-fill-tertiary" />
            <div className="flex-1 space-y-3">
              <span className="block h-9 w-2/3 max-w-md animate-pulse rounded bg-fill-tertiary" />
              <span className="block h-4 w-1/3 max-w-xs animate-pulse rounded bg-fill-quaternary" />
            </div>
          </div>
          <div className="mt-10 grid gap-3 lg:grid-cols-3">
            <span className="block h-48 animate-pulse rounded-[24px] bg-fill-quaternary lg:col-span-2" />
            <span className="block h-48 animate-pulse rounded-[24px] bg-fill-quaternary" />
          </div>
          <p className="sr-only">Loading this psychiatrist&apos;s profile</p>
        </div>
      </div>
    );
  }

  if (error || !provider) {
    notFound();
  }

  const data = provider.data;
  const name = readableName(data.full_name);
  const specialties: string[] = data.specialties ?? [];
  const approaches: string[] = data.treatment_approaches ?? [];
  const certifications: string[] = data.subspecialties ?? [];
  const hospitals: string[] = data.hospital_affiliations ?? [];
  const insurance: string[] = data.insurance_accepted ?? [];
  const where = data.address ? [readable(data.address.city), data.address.state].filter(Boolean).join(", ") : "";
  const hasTraining = Boolean(data.medical_school || data.residency || data.fellowship || certifications.length > 0);
  const online = data.online_presence ?? null;
  type OnlineLink = { href: string; label: string; note: string; icon: React.ReactNode };
  const onlineCandidates: (OnlineLink | null)[] = online
    ? [
        online.website ? { href: online.website, label: "Website", note: "The provider's own site", icon: <Globe aria-hidden className="h-4 w-4" /> } : null,
        online.linkedin ? { href: online.linkedin, label: "LinkedIn profile", note: "Professional background", icon: <Linkedin aria-hidden className="h-4 w-4" /> } : null,
        online.academic_profile ? { href: online.academic_profile, label: "Academic profile", note: "Research and publications", icon: <GraduationCap aria-hidden className="h-4 w-4" /> } : null,
        online.practice_profile ? { href: online.practice_profile, label: "Practice profile", note: "Group or hospital profile", icon: <Building2 aria-hidden className="h-4 w-4" /> } : null,
        ...((online.other_links ?? []) as { url: string; label: string }[]).map((l) => ({ href: l.url, label: l.label, note: "External link", icon: <ExternalLink aria-hidden className="h-4 w-4" /> })),
      ]
    : [];
  const onlineLinks = onlineCandidates.filter((l): l is OnlineLink => l !== null);

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${name} - Psychiatrist`, text: `${name}'s profile on HeyPsych`, url });
      } catch {
        // Sharing was cancelled.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Clipboard unavailable: nothing to do.
    }
  };

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto max-w-[1320px] px-5 pb-24 pt-8 sm:px-8 sm:pt-12">
        <Link
          href="/psychiatrists"
          className="inline-flex min-h-[32px] items-center gap-1.5 text-[14px] font-medium text-evergreen-700 hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <ArrowLeft aria-hidden className="h-4 w-4" /> Find a psychiatrist
        </Link>

        {/* Header ------------------------------------------------------------ */}
        <header className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex items-start gap-4 sm:gap-5">
            <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[18px] bg-terracotta-100 text-[22px] font-semibold text-terracotta-700 sm:h-20 sm:w-20 sm:text-[26px]">
              {initials(name)}
            </span>
            <div className="min-w-0">
              <h1 className="hp-title text-[34px] sm:text-[48px]">{name}</h1>
              <p className="mt-2 text-[16px] text-label-secondary">
                Psychiatrist{specialties.length > 0 ? ` · ${[...new Set(specialties.map(specialtyName))].join(" · ")}` : ""}
              </p>
              {where && (
                <p className="mt-1.5 flex items-center gap-1.5 text-[15px] text-label-secondary">
                  <MapPin aria-hidden className="h-4 w-4 shrink-0 text-label-tertiary" />
                  {where}
                  {data.languages && data.languages.length > 1 && <span className="text-label-tertiary"> · {data.languages.join(", ")}</span>}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {data.phone && (
              <a href={`tel:${data.phone}`} className={`${action} bg-evergreen-700 font-semibold text-white hover:bg-evergreen-800`}>
                <Phone aria-hidden className="h-4 w-4" /> Call {data.phone}
              </a>
            )}
            {data.website && (
              <a href={data.website} target="_blank" rel="noopener noreferrer" className={`${action} bg-surface text-label-primary ring-1 ring-separator-opaque hover:ring-label-tertiary`}>
                <ExternalLink aria-hidden className="h-4 w-4" /> Visit website
              </a>
            )}
            <button type="button" onClick={handleShare} className={`${action} bg-surface text-label-primary ring-1 ring-separator-opaque hover:ring-label-tertiary`}>
              <Share2 aria-hidden className="h-4 w-4" /> {copied ? "Link copied" : "Share profile"}
            </button>
          </div>
        </header>

        <div className="mt-10 grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-4">
          {/* Main ------------------------------------------------------------- */}
          <div className="space-y-3 lg:space-y-4">
            {data.bio && (
              <Section title={`About Dr. ${name.replace(/,.*$/, "").split(" ").pop()}`}>
                <div className="text-[16px] leading-relaxed text-label-secondary">
                  <ParsedContent content={data.bio} />
                </div>
              </Section>
            )}

            {(specialties.length > 0 || approaches.length > 0 || data.treatment_philosophy) && (
              <Section title="Specialties and approaches">
                {specialties.length > 0 && (
                  <>
                    <h3 data-heading="sans" className="text-[14px] font-semibold text-label-secondary">
                      Clinical specialties
                    </h3>
                    <ul className="mt-2.5 flex flex-wrap gap-2">
                      {specialties.map((specialty, idx) => (
                        <li key={idx} className={pill}>
                          <ParsedContent content={specialtyName(specialty)} />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {approaches.length > 0 && (
                  <>
                    <h3 data-heading="sans" className="mt-5 text-[14px] font-semibold text-label-secondary">
                      Treatment approaches
                    </h3>
                    <ul className="mt-2.5 flex flex-wrap gap-2">
                      {approaches.map((approach, idx) => (
                        <li key={idx} className="inline-flex rounded-full bg-botanical-50 px-3.5 py-1.5 text-[14px] text-label-primary">
                          <ParsedContent content={approach.replace("_", " ").replace(/\b\w/g, (l) => l.toUpperCase())} />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {data.treatment_philosophy && (
                  <>
                    <h3 data-heading="sans" className="mt-5 text-[14px] font-semibold text-label-secondary">
                      Treatment philosophy
                    </h3>
                    <div className="mt-2 rounded-[16px] bg-ivory p-4 text-[15px] leading-relaxed text-label-secondary">
                      <ParsedContent content={data.treatment_philosophy} />
                    </div>
                  </>
                )}
              </Section>
            )}

            {hasTraining && (
              <Section title="Education and training" icon={<GraduationCap aria-hidden className="h-5 w-5 text-label-tertiary" />}>
                <dl className="space-y-4">
                  {data.medical_school && (
                    <div>
                      <dt className="text-[14px] font-semibold text-label-primary">Medical school</dt>
                      <dd className="mt-0.5 text-[15px] text-label-secondary">
                        <ParsedContent content={data.medical_school} />
                      </dd>
                    </div>
                  )}
                  {data.residency && (
                    <div>
                      <dt className="text-[14px] font-semibold text-label-primary">Psychiatry residency</dt>
                      <dd className="mt-0.5 text-[15px] text-label-secondary">
                        <ParsedContent content={data.residency} />
                      </dd>
                    </div>
                  )}
                  {data.fellowship && (
                    <div>
                      <dt className="text-[14px] font-semibold text-label-primary">Fellowship</dt>
                      <dd className="mt-0.5 text-[15px] text-label-secondary">
                        <ParsedContent content={data.fellowship} />
                      </dd>
                    </div>
                  )}
                  {certifications.length > 0 && (
                    <div>
                      <dt className="text-[14px] font-semibold text-label-primary">Board certifications</dt>
                      <dd className="mt-2 flex flex-wrap gap-2">
                        {certifications.map((cert, idx) => (
                          <span key={idx} className="inline-flex rounded-full bg-sky-50 px-3.5 py-1.5 text-[14px] text-label-primary">
                            <ParsedContent content={cert} />
                          </span>
                        ))}
                      </dd>
                    </div>
                  )}
                </dl>
              </Section>
            )}

            {hospitals.length > 0 && (
              <Section title="Hospital affiliations" icon={<Building2 aria-hidden className="h-5 w-5 text-label-tertiary" />}>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {hospitals.map((hospital, idx) => (
                    <li key={idx} className="rounded-[16px] bg-ivory px-4 py-3 text-[15px] font-medium text-label-secondary">
                      <ParsedContent content={hospital} />
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {data.research_interests && (
              <Section title="Research and clinical interests">
                <div className="text-[15.5px] leading-relaxed text-label-secondary">
                  <ParsedContent content={data.research_interests} />
                </div>
              </Section>
            )}

            {(data.license_state || provider.npi || data.enumeration_date) && (
              <section className="rounded-[24px] bg-ivory p-6 sm:p-7">
                <h2 data-heading="sans" className="text-[16px] font-semibold text-label-primary">
                  From the national provider registry
                </h2>
                <dl className="mt-3 grid gap-x-6 gap-y-3 text-[15px] sm:grid-cols-3">
                  {provider.npi && (
                    <div>
                      <dt className="text-[13px] text-label-tertiary">NPI</dt>
                      <dd className="font-medium tabular-nums text-label-primary">{provider.npi}</dd>
                    </div>
                  )}
                  {data.license_state && (
                    <div>
                      <dt className="text-[13px] text-label-tertiary">License</dt>
                      <dd className="font-medium text-label-primary">
                        {data.license_state}
                        {data.license_number ? ` · ${data.license_number}` : ""}
                      </dd>
                    </div>
                  )}
                  {data.enumeration_date && (
                    <div>
                      <dt className="text-[13px] text-label-tertiary">In the registry since</dt>
                      <dd className="font-medium tabular-nums text-label-primary">{data.enumeration_date}</dd>
                    </div>
                  )}
                </dl>
                <p className="mt-4 text-[13px] leading-relaxed text-label-tertiary">You can confirm a license with the state medical board.</p>
              </section>
            )}
          </div>

          {/* Sidebar ---------------------------------------------------------- */}
          <aside className="space-y-3 lg:space-y-4">
            <section className="rounded-[24px] bg-white p-6 ring-1 ring-separator">
              <h2 data-heading="sans" className="text-[16px] font-semibold text-label-primary">
                Practice
              </h2>
              {data.practice_name && (
                <p className="mt-3 text-[15.5px] font-medium text-label-primary">
                  <ParsedContent content={data.practice_name} />
                </p>
              )}
              {data.address && (
                <p className="mt-3 flex items-start gap-2.5 text-[15px] text-label-secondary">
                  <MapPin aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-label-tertiary" />
                  <span>
                    {data.address.street && (
                      <>
                        {data.address.street}
                        <br />
                      </>
                    )}
                    {readable(data.address.city)}, {data.address.state} {data.address.zip}
                  </span>
                </p>
              )}
              {data.phone && (
                <a href={`tel:${data.phone}`} className="mt-3 flex min-h-[40px] items-center gap-2.5 text-[15px] font-medium text-evergreen-700 hover:underline">
                  <Phone aria-hidden className="h-4 w-4 shrink-0" /> {data.phone}
                </a>
              )}
              <div className="mt-5 rounded-[16px] bg-terracotta-50 p-4">
                <p className="text-[14px] font-semibold text-label-primary">Before you call</p>
                <p className="mt-1 text-[14px] leading-relaxed text-label-secondary">
                  Ask whether they are taking new patients, which insurance they take, and whether they offer telehealth. The registry doesn&apos;t say.
                </p>
              </div>
            </section>

            {onlineLinks.length > 0 && (
              <section className="rounded-[24px] bg-white p-6 ring-1 ring-separator">
                <h2 data-heading="sans" className="text-[16px] font-semibold text-label-primary">
                  Online
                </h2>
                <ul className="mt-3 space-y-2">
                  {onlineLinks.map((l, idx) => (
                    <li key={idx}>
                      <a href={l.href} target="_blank" rel="noopener noreferrer" className="flex min-h-[52px] items-center gap-3 rounded-[16px] px-3 py-2 ring-1 ring-separator transition-shadow hover:ring-label-tertiary">
                        <span className="text-evergreen-700">{l.icon}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14.5px] font-medium text-label-primary">{l.label}</span>
                          <span className="block text-[12.5px] text-label-tertiary">{l.note}</span>
                        </span>
                        <ExternalLink aria-hidden className="h-3.5 w-3.5 text-label-tertiary" />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {insurance.length > 0 && (
              <section className="rounded-[24px] bg-white p-6 ring-1 ring-separator">
                <h2 data-heading="sans" className="text-[16px] font-semibold text-label-primary">
                  Insurance accepted
                </h2>
                <ul className="mt-3 space-y-1">
                  {insurance.map((plan, idx) => (
                    <li key={idx} className="text-[14.5px] text-label-secondary">
                      <ParsedContent content={plan} />
                    </li>
                  ))}
                </ul>
                <div className="mt-3 rounded-[14px] bg-ivory p-3 text-[13px] text-label-secondary">
                  <ParsedContent content="Always verify your insurance coverage before booking. Check our {link:resource:insurance-guide} for help understanding benefits." />
                </div>
              </section>
            )}

            <p className="flex items-start gap-2.5 rounded-[20px] bg-terracotta-50 px-5 py-4 text-[14px] leading-snug text-label-primary ring-1 ring-terracotta-100">
              <Phone aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-600" />
              <span>
                In crisis, or thinking about suicide? Call or text{" "}
                <a href="tel:988" className="font-semibold text-terracotta-800 underline decoration-terracotta-300 underline-offset-4">
                  988
                </a>
                , any time.
              </span>
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
