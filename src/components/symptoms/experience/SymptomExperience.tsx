/**
 * Symptom experience
 *
 * The whole symptom page, in the same visual language as condition and
 * treatment pages: a banner in the tone of the experience's area, the
 * experience in one line and in people's own words, a way to note it
 * privately, then what it can look like, where it can come from (mental
 * health and otherwise), what it often comes with, a screener, and when to
 * get help. Everything shown comes from the record.
 */

import Link from "next/link";
import { ArrowRight, ClipboardCheck, Phone } from "lucide-react";
import type { SymptomExperience as Model } from "@/domains/symptoms/experience/model";
import { Waves } from "@/components/illustrations/Waves";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { TONE_STYLE } from "@/components/directory/tone";
import { symptomAreaTone } from "@/components/directory/topics";
import { ExampleStepper, NoticedButton, SourceExplorer } from "./SymptomIslands";

function Section({ id, title, intro, children, className = "" }: { id: string; title: string; intro?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`scroll-mt-32 ${className}`}>
      <h2 id={`${id}-title`} className="hp-title text-[30px] sm:text-[38px]">
        {title}
      </h2>
      {intro && <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-label-secondary">{intro}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function SymptomExperience({ symptom: x }: { symptom: Model }) {
  const tone = symptomAreaTone(x.category?.id);
  const t = TONE_STYLE[tone];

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
      <header className="relative isolate overflow-hidden">
        <Waves
          tone={tone}
          seed={x.slug}
          className="absolute right-0 top-0 -z-10 h-[130px] w-full opacity-70 sm:h-[280px] sm:w-[62%] sm:opacity-95 [mask-image:linear-gradient(to_right,transparent,black_40%)]"
        />
        <div className="mx-auto max-w-[1320px] px-5 pb-10 pt-6 sm:px-8 sm:pt-8">
          <Breadcrumbs
            trail={[
              { label: "Understand", href: "/conditions" },
              { label: "Symptoms", href: "/symptoms" },
              ...(x.category ? [{ label: x.category.name, href: `/symptoms#${x.category.id}` }] : []),
            ]}
            current={x.name}
          />
          <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
            <div className="min-w-0">
              <h1 itemProp="name headline" className="hp-display text-[48px] sm:text-[72px] lg:text-[84px]">
                {x.name}
              </h1>
              <p itemProp="abstract" className="mt-5 max-w-[42rem] text-[18px] leading-relaxed text-label-primary sm:text-[20px]">
                {x.lede}
              </p>

              {x.phrases.length > 0 && (
                <ul aria-label="How people describe it" className="mt-5 flex flex-wrap gap-2">
                  {x.phrases.map((phrase) => (
                    <li key={phrase} className={`rounded-[18px] rounded-bl-md px-3.5 py-1.5 text-[14.5px] italic text-label-secondary ${t.ground} ring-1 ring-black/[0.04]`}>
                      “{phrase}”
                    </li>
                  ))}
                </ul>
              )}
              {x.aliases.length > 0 && <p className="mt-4 text-[14px] text-label-tertiary">Also called {x.aliases.join(", ")}.</p>}

              <NoticedButton slug={x.slug} name={x.name} />
            </div>

            {x.glance.length > 0 && (
              <ul aria-label="At a glance" className="grid gap-2.5 sm:grid-cols-3 lg:grid-cols-1">
                {x.glance.map((tile) => (
                  <li key={tile.id}>
                    <a
                      href={tile.href}
                      className={`group block rounded-[20px] p-4 ring-1 transition-colors sm:p-5 ${
                        tile.id === "help" ? "bg-terracotta-50 ring-terracotta-100 hover:ring-terracotta-200" : "bg-surface/90 ring-separator hover:ring-evergreen-300"
                      }`}
                    >
                      <span className={`block text-[12px] font-semibold uppercase tracking-[0.08em] ${tile.id === "help" ? "text-terracotta-800" : t.ink}`}>{tile.label}</span>
                      <span className="mt-1.5 block text-[15.5px] leading-snug text-label-primary">{tile.value}</span>
                    </a>
                  </li>
                ))}
              </ul>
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
                <ExampleStepper examples={x.examples} />
              </Section>
            )}
            {x.related.length > 0 && (
              <Section id="comes-with" title="Often comes with" intro="Other experiences that commonly show up alongside it.">
                <ul className="flex flex-wrap gap-2">
                  {x.related.map((r) => (
                    <li key={r.slug}>
                      <Link
                        href={`/symptoms/${r.slug}`}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-4 text-[15px] font-medium text-label-primary ring-1 ring-separator transition-colors hover:text-evergreen-800 hover:ring-evergreen-300"
                      >
                        {r.name} <ArrowRight aria-hidden className="h-4 w-4 text-label-tertiary" />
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

        <div className={`grid gap-6 ${x.assessments.length > 0 ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:gap-10" : ""}`}>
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
            <div className="rounded-[26px] bg-evergreen-50 p-6 ring-1 ring-evergreen-100 sm:p-8">
              {x.whenToSeekHelp.length > 0 && (
                <ul className="grid gap-3">
                  {x.whenToSeekHelp.map((item) => (
                    <li key={item} className="flex gap-3 text-[16px] leading-snug text-label-primary">
                      <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-evergreen-600" />
                      {item}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link href="/psychiatrists" className="inline-flex min-h-11 items-center rounded-full bg-evergreen-800 px-5 text-[15px] font-semibold text-white hover:bg-evergreen-900">
                  Find a psychiatrist
                </Link>
                <a href="tel:988" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-terracotta-50 px-5 text-[15px] font-semibold text-terracotta-800 ring-1 ring-terracotta-200 hover:ring-terracotta-300">
                  <Phone aria-hidden className="h-4 w-4" /> In crisis? Call or text 988
                </a>
                <Link href="/symptoms" className="inline-flex min-h-11 items-center px-2 text-[15px] font-medium text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                  Explore other symptoms
                </Link>
              </div>
            </div>
          </Section>
        </div>

        <footer className="border-t border-separator pt-6">
          <p className="max-w-3xl text-[13px] leading-relaxed text-label-tertiary">
            General information about a common experience, not a diagnosis or medical advice. What you are going through may have many explanations; a qualified professional can help you understand yours.
            {x.lastReviewed && <> Reviewed {x.lastReviewed}.</>}
          </p>
        </footer>
      </div>
    </div>
  );
}
