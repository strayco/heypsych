/**
 * Symptom experience
 *
 * The whole symptom page, in the language of the condition references: the
 * experience named large, in one plain line and in people's own words, a way
 * to note it privately, then what it can look like, where it can come from
 * (mental health and otherwise, chosen one at a time), what it often comes
 * with, a screener, and when to get help. Typography over cards; everything
 * shown comes from the record.
 */

import Link from "next/link";
import { ArrowRight, ClipboardCheck, Phone } from "lucide-react";
import type { SymptomExperience as Model } from "@/domains/symptoms/experience/model";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { TONE_STYLE } from "@/components/directory/tone";
import { symptomAreaTone } from "@/components/directory/topics";
import { NoticedButton, SourceExplorer } from "./SymptomIslands";

function Section({ id, title, intro, children, className = "" }: { id: string; title: string; intro?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`scroll-mt-32 ${className}`}>
      <h2 id={`${id}-title`} className="hp-heading">
        {title}
      </h2>
      {intro && <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-label-secondary">{intro}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** "2025-01-15" → "January 2025"; anything else as written. */
function reviewed(value: string): string {
  const m = value.match(/^(\d{4})-(\d{2})/);
  if (!m) return value;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function SymptomExperience({ symptom: x }: { symptom: Model }) {
  const t = TONE_STYLE[symptomAreaTone(x.category?.id)];
  // One display line per page: short names carry the display size, long ones the title size.
  const role = x.name.length <= 16 ? "hp-display" : "hp-title";

  const nav = [
    x.examples.length > 0 ? { id: "looks-like", label: "What it looks like" } : null,
    x.conditions.length > 0 || x.otherCauses.length > 0 ? { id: "causes", label: "Where it comes from" } : null,
    x.related.length > 0 ? { id: "comes-with", label: "Often comes with" } : null,
    x.assessments.length > 0 ? { id: "check-in", label: "Check in" } : null,
    { id: "get-help", label: "Get help" },
  ].filter((n): n is { id: string; label: string } => Boolean(n));

  return (
    <div itemScope itemType="https://schema.org/MedicalWebPage">
      {/* Opening ------------------------------------------------------------ */}
      <header>
        <div className="mx-auto max-w-[1320px] px-5 pb-10 pt-6 sm:px-8 sm:pt-8">
          <Breadcrumbs
            trail={[
              { label: "Understand", href: "/conditions" },
              { label: "Symptoms", href: "/symptoms" },
              ...(x.category ? [{ label: x.category.name, href: `/symptoms#${x.category.id}` }] : []),
            ]}
            current={x.name}
          />
          <div className="mt-5 grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
            <div className="min-w-0">
              <h1 itemProp="name headline" className={role}>
                {x.name}
              </h1>
              <p itemProp="abstract" className="hp-lede mt-5 max-w-[42rem] text-label-primary">
                {x.lede}
              </p>

              {x.phrases.length > 0 && (
                <ul aria-label="How people describe it" className="mt-5 flex flex-wrap gap-x-5 gap-y-1">
                  {x.phrases.map((phrase) => (
                    <li key={phrase} className="font-display text-[17px] italic leading-relaxed text-label-secondary">
                      “{phrase}”
                    </li>
                  ))}
                </ul>
              )}
              {x.aliases.length > 0 && <p className="mt-4 text-[14px] text-label-tertiary">Also called {x.aliases.join(", ")}.</p>}

              <NoticedButton slug={x.slug} name={x.name} />
            </div>

            {x.glance.length > 0 && (
              <dl aria-label="At a glance" className="border-t border-separator">
                {x.glance.map((tile) => (
                  <div key={tile.id} className="border-b border-separator">
                    <a href={tile.href} className="group block py-4">
                      <dt className={`flex items-center gap-2 text-[13px] font-semibold ${tile.id === "help" ? "text-terracotta-800" : t.ink}`}>
                        <span aria-hidden className={`h-2 w-2 rounded-full ${tile.id === "help" ? "bg-terracotta-500" : t.dot}`} />
                        {tile.label}
                      </dt>
                      <dd className="mt-1 text-[16px] leading-snug text-label-primary group-hover:text-evergreen-800">{tile.value}</dd>
                    </a>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
      </header>

      {nav.length > 1 && (
        <nav aria-label="On this page" className="sticky top-16 z-20 border-y border-separator bg-canvas/90 backdrop-blur">
          <ul className="mx-auto flex max-w-[1320px] gap-1 overflow-x-auto px-5 py-2 [scrollbar-width:none] sm:px-8 [&::-webkit-scrollbar]:hidden">
            {nav.map((item) => (
              <li key={item.id} className="shrink-0">
                <a href={`#${item.id}`} className="flex min-h-10 items-center rounded-full px-4 text-[14.5px] font-medium text-label-secondary hover:bg-fill-quaternary hover:text-label-primary">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="mx-auto max-w-[1320px] space-y-16 px-5 pb-16 pt-12 sm:space-y-20 sm:px-8 sm:pt-16">
        {(x.examples.length > 0 || x.related.length > 0) && (
          <div className="grid gap-14 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-16">
            {x.examples.length > 0 && (
              <Section id="looks-like" title="What it can look like" intro="Everyday moments people describe.">
                <ul className="space-y-5">
                  {x.examples.map((e) => (
                    <li key={e} className="border-l-2 border-evergreen-200 pl-5 font-display text-[19px] leading-snug text-label-primary sm:text-[21px]">
                      {e}
                    </li>
                  ))}
                </ul>
              </Section>
            )}
            {x.related.length > 0 && (
              <Section id="comes-with" title="Often comes with" intro="Other experiences that commonly show up alongside it.">
                <ul className="border-t border-separator">
                  {x.related.map((r) => (
                    <li key={r.slug} className="border-b border-separator">
                      <Link href={`/symptoms/${r.slug}`} className="group flex min-h-12 items-center justify-between gap-3 py-3 text-[16px] font-medium text-label-primary hover:text-evergreen-800">
                        {r.name}
                        <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-label-tertiary transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </div>
        )}

        {(x.conditions.length > 0 || x.otherCauses.length > 0) && (
          <Section id="causes" title="Where it can come from" intro="Many things can cause this. Only a clinician can tell which applies to you.">
            <SourceExplorer conditions={x.conditions} otherCauses={x.otherCauses} symptomName={x.name} />
          </Section>
        )}

        <div className={`grid gap-12 ${x.assessments.length > 0 ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-16" : ""}`}>
          {x.assessments.length > 0 && (
            <Section id="check-in" title="Check in with yourself" intro="A short, validated questionnaire can help you put words to it before an appointment.">
              <ul className="space-y-2.5">
                {x.assessments.map((a) => (
                  <li key={a.href}>
                    <Link href={a.href} className="group flex items-start gap-4 rounded-[20px] bg-surface p-5 ring-1 ring-separator transition-shadow hover:shadow-elevated">
                      <ClipboardCheck aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-evergreen-700" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16.5px] font-semibold text-label-primary group-hover:text-evergreen-800">{a.label}</span>
                        {a.relevance && <span className="mt-1 block text-[14.5px] leading-snug text-label-secondary">{a.relevance}</span>}
                      </span>
                      <ArrowRight aria-hidden className="mt-1 h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <Section id="get-help" title="When to get help">
            {x.whenToSeekHelp.length > 0 && (
              <ul className="grid gap-3">
                {x.whenToSeekHelp.map((item) => (
                  <li key={item} className="flex gap-3 text-[16.5px] leading-snug text-label-primary">
                    <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-evergreen-600" />
                    {item}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/psychiatrists" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-evergreen-800 px-6 text-[15.5px] font-semibold text-white hover:bg-evergreen-900">
                Find a psychiatrist <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
              <a href="tel:988" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-terracotta-50 px-5 text-[15px] font-semibold text-terracotta-800 ring-1 ring-terracotta-200 hover:ring-terracotta-300">
                <Phone aria-hidden className="h-4 w-4" /> In crisis? Call or text 988
              </a>
              <Link href="/symptoms" className="inline-flex min-h-12 items-center px-2 text-[15px] font-medium text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                Other symptoms
              </Link>
            </div>
          </Section>
        </div>

        <footer className="border-t border-separator pt-6">
          <p className="text-[14px] text-label-tertiary">
            Educational information, not a diagnosis.{x.lastReviewed && <> Reviewed {reviewed(x.lastReviewed)}.</>}
          </p>
        </footer>
      </div>
    </div>
  );
}
