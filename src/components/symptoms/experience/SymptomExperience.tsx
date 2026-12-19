/**
 * A symptom, as a path from what someone notices to what to do about it.
 *
 * The experience named large, in one plain line and in people's own words;
 * then three steps on one path: what you might notice (everyday moments, and
 * a private list to keep), what it can relate to (conditions it is part of,
 * how clinicians describe it there, causes outside mental health, and what
 * it often comes with), and what to do next (when to get help, a screener to
 * check in with, finding care). Urgent help sits at the top when the record
 * names thoughts of self-harm among when to get help. Everything shown comes
 * from the record; nothing suggests which explanation applies to the reader.
 */

import Link from "next/link";
import { ArrowRight, ClipboardCheck, Phone } from "lucide-react";
import type { SymptomExperience as Model } from "@/domains/symptoms/experience/model";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { TONE_STYLE } from "@/components/directory/tone";
import { symptomAreaTone } from "@/components/directory/topics";
import { NoticedButton, SourceExplorer } from "./SymptomIslands";

/** One step on the path: a numbered node, the step's title and its content. */
function Step({ n, id, title, intro, last = false, children }: { n: number; id: string; title: string; intro?: string; last?: boolean; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`relative scroll-mt-28 lg:grid lg:grid-cols-[4.5rem_minmax(0,1fr)] lg:gap-x-6 ${last ? "" : "pb-14 sm:pb-20"}`}>
      {/* The path between steps: drawn, not read; the numbered headings carry the order. */}
      {!last && <span aria-hidden className="absolute bottom-0 left-[27px] top-14 hidden w-px bg-separator-opaque lg:block" />}
      <span aria-hidden className="relative z-10 hidden h-14 w-14 items-center justify-center rounded-full bg-surface font-display text-[24px] font-semibold text-evergreen-800 shadow-soft ring-1 ring-separator-opaque lg:flex">
        {n}
      </span>
      <div className="min-w-0">
        <h2 id={`${id}-title`} className="hp-heading flex items-center gap-3.5 lg:mt-3 lg:text-[2.5rem]">
          <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface font-display text-[19px] font-semibold text-evergreen-800 shadow-soft ring-1 ring-separator-opaque lg:hidden">
            {n}
          </span>
          <span>
            <span className="sr-only">Step {n}: </span>
            {title}
          </span>
        </h2>
        {intro && <p className="mt-3 max-w-2xl text-[16.5px] leading-relaxed text-label-secondary">{intro}</p>}
        <div className="mt-6 sm:mt-7">{children}</div>
      </div>
    </section>
  );
}

/** "2025-01-15" → "January 2025"; anything else as written. */
function reviewed(value: string): string {
  const m = value.match(/^(\d{4})-(\d{2})/);
  if (!m) return value;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

function UrgentHelp({ className = "" }: { className?: string }) {
  return (
    <p className={`flex items-start gap-2.5 rounded-2xl bg-terracotta-50 px-4 py-3 text-[15px] leading-snug text-label-primary ring-1 ring-terracotta-100 ${className}`}>
      <Phone aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-700" />
      <span>
        Thinking about suicide or self-harm, or worried about someone?{" "}
        <a href="tel:988" className="font-semibold underline decoration-terracotta-300 underline-offset-4">
          Call or text 988
        </a>{" "}
        (US), any time. In immediate danger, call 911.
      </span>
    </p>
  );
}

export function SymptomExperience({ symptom: x }: { symptom: Model }) {
  const t = TONE_STYLE[symptomAreaTone(x.category?.id)];
  // One display line per page: short names carry the display size, long ones the title size.
  const role = x.name.length <= 16 ? "hp-display" : "hp-title";
  const partOf = x.glance.find((g) => g.id === "conditions")?.value ?? null;
  const helpIf = x.glance.find((g) => g.id === "help")?.value ?? null;

  const steps = [
    x.examples.length > 0 ? { n: 0, id: "looks-like", title: "What you might notice", line: x.phrases[0] ? `“${x.phrases[0]}”, and other everyday moments` : "Everyday moments people describe" } : null,
    x.conditions.length > 0 || x.otherCauses.length > 0
      ? { n: 0, id: "causes", title: "What it can relate to", line: [partOf ? `Can be part of ${partOf}` : null, x.otherCauses.length ? "not always mental health" : null].filter(Boolean).join("; ") || "What can cause it" }
      : null,
    { n: 0, id: "get-help", title: "What to do next", line: helpIf ? `Get help if ${helpIf.charAt(0).toLowerCase()}${helpIf.slice(1)}` : "When to get help, and where" },
  ]
    .filter((s): s is { n: number; id: string; title: string; line: string } => s !== null)
    .map((s, i) => ({ ...s, n: i + 1 }));
  const stepOf = (id: string) => steps.find((s) => s.id === id)!;

  return (
    <div itemScope itemType="https://schema.org/MedicalWebPage">
      {/* Opening ------------------------------------------------------------ */}
      <header>
        <div className="mx-auto max-w-[1320px] px-5 pb-12 pt-6 sm:px-8 sm:pt-8 lg:pb-16">
          <Breadcrumbs
            trail={[
              { label: "Understand", href: "/conditions" },
              { label: "Symptoms", href: "/symptoms" },
              ...(x.category ? [{ label: x.category.name, href: `/symptoms#${x.category.id}` }] : []),
            ]}
            current={x.name}
          />
          <div className="mt-5 grid gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start lg:gap-16">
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
              {x.urgent && <UrgentHelp className="mt-6 max-w-[42rem]" />}
            </div>

            {/* The path, at a glance: every step in view, each a link to it. */}
            <nav aria-label="On this page" className="lg:pt-3">
              <p className={`flex items-center gap-2 text-[13px] font-semibold ${t.ink}`}>
                <span aria-hidden className={`h-2 w-2 rounded-full ${t.dot}`} />
                {x.category ? x.category.name : "Symptom"}
              </p>
              <ol className="relative mt-3">
                <span aria-hidden className="absolute bottom-6 left-[19px] top-6 w-px bg-separator-opaque" />
                {steps.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="group relative flex items-start gap-4 rounded-[18px] py-2.5 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                      <span aria-hidden className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface font-display text-[18px] font-semibold text-evergreen-800 shadow-soft ring-1 ring-separator-opaque group-hover:ring-evergreen-400">
                        {s.n}
                      </span>
                      <span className="min-w-0 pt-1">
                        <span className="block text-[16px] font-semibold text-label-primary group-hover:text-evergreen-800">{s.title}</span>
                        <span className="mt-0.5 block text-[14.5px] leading-snug text-label-secondary">{s.line}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-5 pb-16 sm:px-8">
        <div className="border-t border-separator pt-12 sm:pt-16">
          {x.examples.length > 0 && (
            <Step n={stepOf("looks-like").n} id="looks-like" title="What you might notice" intro="Everyday moments people describe. They are examples, not a checklist.">
              <div className="grid gap-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-14">
                <ul className="space-y-5">
                  {x.examples.map((e) => (
                    <li key={e} className="border-l-2 border-evergreen-200 pl-5 font-display text-[19px] leading-snug text-label-primary sm:text-[21px]">
                      {e}
                    </li>
                  ))}
                </ul>
                <div>
                  <p className="text-[15.5px] leading-relaxed text-label-secondary">Noticing it yourself? Keep a private note, with how long it has been going on, to bring to an appointment.</p>
                  <NoticedButton slug={x.slug} name={x.name} />
                </div>
              </div>
            </Step>
          )}

          {(x.conditions.length > 0 || x.otherCauses.length > 0) && (
            <Step n={stepOf("causes").n} id="causes" title="What it can relate to" intro="Many things can cause this. Only a clinician can tell which applies to you.">
              <SourceExplorer conditions={x.conditions} otherCauses={x.otherCauses} symptomName={x.name} />
              {x.related.length > 0 && (
                <div id="comes-with" className="mt-12 scroll-mt-28">
                  <h3 className="hp-heading">Often comes with</h3>
                  <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-label-secondary">Other experiences that commonly show up alongside it.</p>
                  <ul className="mt-5 flex flex-wrap gap-2.5">
                    {x.related.map((r) => (
                      <li key={r.slug}>
                        <Link href={`/symptoms/${r.slug}`} className="group inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 text-[15.5px] font-medium text-label-primary ring-1 ring-separator transition-shadow hover:text-evergreen-800 hover:shadow-soft">
                          {r.name}
                          <ArrowRight aria-hidden className="h-4 w-4 text-label-tertiary transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Step>
          )}

          <Step n={stepOf("get-help").n} id="get-help" title="What to do next" last>
            <div className={`grid gap-10 ${x.assessments.length > 0 ? "lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-14" : ""}`}>
              <div>
                <h3 className="hp-subheading">When to get help</h3>
                {x.whenToSeekHelp.length > 0 && (
                  <ul className="mt-3 grid gap-3">
                    {x.whenToSeekHelp.map((item) => (
                      <li key={item} className="flex gap-3 text-[16.5px] leading-snug text-label-primary">
                        <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-evergreen-600" />
                        {item}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {x.assessments.length > 0 && (
                <div id="check-in" className="scroll-mt-28">
                  <h3 className="hp-subheading">Check in with yourself</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-label-secondary">A short, validated questionnaire can help you put words to it before an appointment. Your answers stay in your browser.</p>
                  <ul className="mt-4 space-y-2.5">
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
                </div>
              )}
            </div>

            <ul className="mt-10 grid gap-3 md:grid-cols-2">
              <li>
                <Link href="/psychiatrists" className="group flex min-h-[5.25rem] items-center justify-between gap-4 rounded-[24px] bg-evergreen-800 px-6 py-5 text-white transition-colors hover:bg-evergreen-900">
                  <span>
                    <span className="block text-[18px] font-semibold">Find a psychiatrist</span>
                    <span className="mt-1 block text-[15px] text-white/80">Psychiatrists who assess, diagnose and prescribe, by location.</span>
                  </span>
                  <ArrowRight aria-hidden className="h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </Link>
              </li>
              <li>
                <Link href="/find-support" className="group flex min-h-[5.25rem] items-center justify-between gap-4 rounded-[24px] bg-surface px-6 py-5 ring-1 ring-separator transition-shadow hover:shadow-elevated">
                  <span>
                    <span className="block text-[18px] font-semibold text-label-primary">Other kinds of help</span>
                    <span className="mt-1 block text-[15px] text-label-secondary">Your own doctor, therapists, online care and support lines.</span>
                  </span>
                  <ArrowRight aria-hidden className="h-5 w-5 shrink-0 text-evergreen-700 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </Link>
              </li>
            </ul>
            <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
              <a href="tel:988" className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-terracotta-800 underline decoration-terracotta-200 underline-offset-4 hover:decoration-terracotta-600">
                <Phone aria-hidden className="h-4 w-4" /> In crisis? Call or text 988
              </a>
              <Link href="/symptoms" className="inline-flex min-h-10 items-center font-medium text-evergreen-800 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                Other symptoms
              </Link>
            </p>
          </Step>
        </div>

        <footer className="mt-16 border-t border-separator pt-6">
          <p className="text-[14px] text-label-tertiary">
            Educational information, not a diagnosis.{x.lastReviewed && <> Reviewed {reviewed(x.lastReviewed)}.</>}
          </p>
        </footer>
      </div>
    </div>
  );
}
