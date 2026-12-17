/**
 * Patient tool experience
 *
 * An app or online service, laid out to decide with: what it is in one line,
 * the facts that decide most choices (what you get, cost, how you start, and
 * what to know first), then the questions people actually have — is it for
 * me, what is it for, what does it cost, is it safe and private, what else is
 * there — before the full guide.
 *
 * Commercial behaviour is unchanged: the outbound links (affiliate kill
 * switch and sponsored disclosure included) arrive ready-made as `outbound`.
 */

import Link from "next/link";
import { ArrowRight, Check, Minus, Phone } from "lucide-react";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import { ProductMonogram } from "@/components/catalog/ProductChip";
import { GuideChapters, type GuideChapter } from "@/components/guide/GuideChapters";
import type { ToolAvailability, ToolExperience as Model } from "@/domains/patient-tools/experience/model";
import { SaveButton } from "@/components/patient-tools/shelves/SaveButton";
import { SavedTray } from "@/components/patient-tools/shelves/SavedTray";
import { PairList } from "@/components/care/Pairs";
import { CONTAINER } from "@/components/care/tones";

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-[136px] border-t border-separator py-12 first:border-t-0 sm:py-16">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.3fr)_minmax(0,1fr)] lg:gap-14">
        <div>
          <h2 id={`${id}-title`} className="hp-heading text-[28px] sm:text-[32px]">
            {title}
          </h2>
          {intro && <p className="mt-2.5 max-w-[24rem] text-[15.5px] leading-relaxed text-label-secondary">{intro}</p>}
        </div>
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}

function EvidenceMeter({ step, label }: { step: number; label: string }) {
  return (
    <div>
      <div className="flex gap-1.5" role="img" aria-label={`Evidence: ${label}`}>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} aria-hidden="true" className={`h-2 flex-1 rounded-full ${i <= step ? "bg-evergreen-600" : "bg-fill-tertiary"}`} />
        ))}
      </div>
      <p className="mt-2 text-[15px] font-medium text-label-primary">{label}</p>
    </div>
  );
}

function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Vendor-checked availability, stated plainly with where we checked it. */
function AvailabilityNote({ a, name, hasAlternatives }: { a: ToolAvailability; name: string; hasAlternatives: boolean }) {
  const gone = a.state === "discontinued";
  return (
    <div role="note" className={`mt-5 max-w-2xl rounded-[18px] px-4 py-3.5 ${gone ? "bg-fill-tertiary" : "bg-caution-50"}`}>
      <p className="text-[15px] font-medium text-label-primary">{gone ? `${name} is no longer available.` : "Available with limits."}</p>
      {a.note && <p className="mt-1 text-[14px] leading-relaxed text-label-secondary">{a.note}</p>}
      <p className="mt-2 text-[12px] text-label-tertiary">
        Checked {a.checked}
        {a.sources.length > 0 && " · "}
        {a.sources.slice(0, 3).map((src, i) => (
          <span key={src}>
            {i > 0 && ", "}
            <a href={src} rel="noopener nofollow" target="_blank" className="underline underline-offset-2 hover:text-label-secondary">
              {sourceHost(src)}
            </a>
          </span>
        ))}
        {gone && hasAlternatives && (
          <>
            {" · "}
            <a href="#compare" className="text-evergreen-700 hover:underline">
              See alternatives
            </a>
          </>
        )}
      </p>
    </div>
  );
}

export interface ToolExperienceProps {
  tool: Model;
  reviewed: { label: string; url: string; date: string | null };
  /** Null when there is nothing to visit (a discontinued app). */
  outbound: React.ReactNode | null;
  related: { slug: string; name: string; oneLiner: string | null }[];
  compare: { slug: string; name: string; href: string }[];
  guide: GuideChapter[];
}

export function ToolExperience({ tool: x, reviewed, outbound, related, compare, guide }: ToolExperienceProps) {
  const nav = [
    x.fit.good.length + x.fit.poor.length > 0 ? { id: "fit", label: "Who it suits" } : null,
    x.uses.length > 0 || x.conditions.length > 0 ? { id: "uses", label: "What it's for" } : null,
    { id: "cost", label: "Cost" },
    { id: "privacy", label: "Evidence and privacy" },
    related.length > 0 || compare.length > 0 ? { id: "compare", label: "Alternatives" } : null,
    guide.length > 0 ? { id: "full-guide", label: "Full guide" } : null,
  ].filter((n): n is { id: string; label: string } => Boolean(n));

  return (
    <div itemScope itemType="https://schema.org/MedicalWebPage">
      {/* Opening ------------------------------------------------------------ */}
      <header className={`${CONTAINER} pb-10 pt-8 sm:pb-12 sm:pt-12`}>
        <Breadcrumbs
          trail={[
            { label: "Find care", href: "/find-support" },
            { label: "Apps and online care", href: "/tools" },
          ]}
          current={x.name}
        />
        <div className="mt-6">
          <div className="min-w-0">
            <div className="flex items-center gap-3.5">
              <ProductMonogram slug={x.slug} name={x.name} size={52} />
              {x.kind && <p className="text-[14.5px] font-medium text-label-secondary">{x.kind}</p>}
            </div>
            <h1 itemProp="name headline" className="hp-title mt-4">
              {x.name}
            </h1>
            <p itemProp="abstract" data-speakable className="direct-answer mt-4 max-w-[44rem] text-[19px] leading-snug text-label-primary sm:text-[21px]">
              {x.lede}
            </p>
            {x.availability && <AvailabilityNote a={x.availability} name={x.name} hasAlternatives={related.length + compare.length > 0} />}
            {x.summary && x.summary !== x.lede && <p className="mt-3 max-w-[44rem] text-[16px] leading-relaxed text-label-secondary">{x.summary}</p>}
            <p className="mt-4 text-[13px] text-label-tertiary">
              <a href={reviewed.url} className="font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-2 hover:decoration-evergreen-700">
                {reviewed.label}
              </a>
              {reviewed.date ? ` · ${reviewed.date}` : ""}
            </p>
          </div>
        </div>

        {x.glance.length > 0 && (
          <div className="-mx-5 mt-8 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
            {x.glance.map((tile, i) => (
              <a
                key={tile.id}
                href={tile.href}
                className={`flex w-[15.5rem] shrink-0 snap-start flex-col rounded-[22px] p-5 ring-1 transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:w-auto ${
                  tile.tone === "caution"
                    ? "bg-terracotta-50 ring-terracotta-100 hover:ring-terracotta-200"
                    : i === 0
                      ? "bg-botanical-50 ring-transparent hover:ring-botanical-200"
                      : "bg-white ring-separator hover:ring-separator-opaque"
                }`}
              >
                <p className={`hp-eyebrow ${tile.tone === "caution" ? "text-terracotta-700" : i === 0 ? "text-botanical-800" : ""}`}>{tile.label}</p>
                <p className="mt-2 text-[16.5px] font-semibold leading-snug text-label-primary">
                  {tile.tone === "caution" && <Phone aria-hidden className="mr-1.5 inline h-4 w-4 -translate-y-px text-terracotta-600" />}
                  {tile.value}
                </p>
                {tile.sub && <p className="mt-1.5 text-[13.5px] leading-snug text-label-secondary">{tile.sub}</p>}
              </a>
            ))}
          </div>
        )}

        <div className="mt-6 flex max-w-3xl flex-col gap-3">
          {outbound}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <SaveButton slug={x.slug} name={x.name} variant="pill" />
            <span className="text-[13px] text-label-tertiary">Saved items stay on this device.</span>
          </div>
        </div>
      </header>

      {nav.length > 1 && (
        <nav aria-label="On this page" className="sticky top-[68px] z-20 border-y border-separator bg-canvas/95 backdrop-blur">
          <ul className={`${CONTAINER} flex gap-1 overflow-x-auto py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}>
            {nav.map((item) => (
              <li key={item.id} className="shrink-0">
                <a
                  href={`#${item.id}`}
                  className="flex min-h-[40px] items-center rounded-full px-3.5 text-[14px] font-medium text-label-secondary hover:bg-fill-quaternary hover:text-label-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className={CONTAINER}>
        {x.fit.good.length + x.fit.poor.length > 0 && (
          <Section id="fit" title="Who it suits" intro="Both sides, from the record. Its limits are as much a part of choosing as its strengths.">
            <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
              {x.fit.good.length > 0 && (
                <div>
                  <h3 className="hp-subheading border-b border-separator pb-2.5">A good fit for</h3>
                  <ul className="divide-y divide-separator">
                    {x.fit.good.map((g) => (
                      <li key={g} className="flex gap-3 py-3 text-[16px] leading-relaxed text-label-primary">
                        <Check aria-hidden className="mt-1 h-4 w-4 shrink-0 text-evergreen-700" />
                        {g}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {x.fit.poor.length > 0 && (
                <div>
                  <h3 className="hp-subheading border-b border-separator pb-2.5">Not the right fit for</h3>
                  <ul className="divide-y divide-separator">
                    {x.fit.poor.map((p) => (
                      <li key={p} className="flex gap-3 py-3 text-[16px] leading-relaxed text-label-primary">
                        <Minus aria-hidden className="mt-1 h-4 w-4 shrink-0 text-terracotta-600" />
                        {p}
                      </li>
                    ))}
                  </ul>
                  {(related.length > 0 || compare.length > 0) && (
                    <a href="#compare" className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                      See alternatives
                    </a>
                  )}
                </div>
              )}
            </div>
          </Section>
        )}

        {(x.uses.length > 0 || x.conditions.length > 0) && (
          <Section id="uses" title="What it's for">
            {x.uses.length > 0 && (
              <ul className="grid gap-2 sm:grid-cols-2">
                {x.uses.map((use) => (
                  <li key={use} className="flex gap-3 rounded-[18px] bg-white px-4 py-3.5 text-[15px] leading-snug text-label-primary ring-1 ring-separator">
                    <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-evergreen-500" />
                    {use}
                  </li>
                ))}
              </ul>
            )}
            {x.conditions.length > 0 && (
              <div className={x.uses.length > 0 ? "mt-6" : ""}>
                <h3 data-heading="sans" className="text-[14.5px] font-semibold text-label-secondary">
                  Conditions it can help with
                </h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {x.conditions.map((c) => (
                    <li key={c.slug}>
                      <Link
                        href={`/conditions/${c.slug}`}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-sky-50 px-4 text-[15px] font-medium text-sky-800 ring-1 ring-transparent transition-shadow hover:ring-sky-200"
                      >
                        {c.name} <ArrowRight aria-hidden className="h-3.5 w-3.5" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Section>
        )}

        <Section id="cost" title="What it costs">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div className="rounded-[24px] bg-white p-6 ring-1 ring-separator sm:p-7">
              <p className="text-[13px] font-medium text-label-tertiary">{x.cost.model}</p>
              <p className={`mt-1.5 font-semibold leading-tight tracking-[-0.01em] text-label-primary ${x.cost.headline.length > 22 ? "text-[22px] sm:text-[24px]" : "text-[30px] sm:text-[36px]"}`}>{x.cost.headline}</p>
              {(x.cost.freeTier || x.cost.insurance) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {x.cost.freeTier && <span className="rounded-full bg-botanical-50 px-3 py-1 text-[13px] font-medium text-botanical-800">Free tier</span>}
                  {x.cost.insurance && <span className="rounded-full bg-botanical-50 px-3 py-1 text-[13px] font-medium text-botanical-800">Insurance may cover it</span>}
                </div>
              )}
              <p className="mt-5 border-t border-separator pt-4 text-[15px] text-label-primary">
                <span className="text-label-tertiary">How you start: </span>
                {x.start}
              </p>
            </div>
            <div className="flex flex-col gap-3">
              {x.cost.year && (
                <div className="rounded-[24px] bg-ivory p-6">
                  <p className="hp-eyebrow">Over a year</p>
                  <p className="mt-1.5 text-[22px] font-semibold text-label-primary">{x.cost.year.headline}</p>
                  <p className="mt-0.5 text-[14px] text-label-secondary">{x.cost.year.working}</p>
                  {x.cost.year.note && <p className="mt-2 text-[14px] leading-snug text-label-secondary">{x.cost.year.note}</p>}
                  <p className="mt-2 text-[12px] text-label-tertiary">Worked out from the listed price. Check the vendor for today&rsquo;s price.</p>
                </div>
              )}
              <p className="px-1 text-[15.5px] leading-relaxed text-label-secondary">{x.cost.notes ?? "Prices change. Check the current price on the official site before you sign up."}</p>
            </div>
          </div>
        </Section>

        <Section id="privacy" title="Evidence and privacy">
          <div className="grid gap-3 lg:grid-cols-3">
            <div className="rounded-[24px] bg-white p-6 ring-1 ring-separator">
              <p className="hp-eyebrow">Privacy</p>
              <div className="mt-3 flex items-center gap-4">
                <span
                  className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full font-semibold ${x.privacy.grade ? "bg-evergreen-700 text-[26px] text-white" : "bg-fill-tertiary text-[13px] text-label-secondary"}`}
                >
                  {x.privacy.grade ?? "N/R"}
                </span>
                <p className="text-[14px] text-label-secondary">{x.privacy.grade ? "Our privacy grade, from the facts below" : "Not yet rated"}</p>
              </div>
              <dl className="mt-4 space-y-2">
                {x.privacy.rows.map((row) => {
                  const long = row.value.length > 28;
                  return (
                    <div key={row.label} className={`text-[14px] ${long ? "border-t border-separator pt-2" : "flex items-center justify-between gap-3"}`}>
                      <dt className="text-label-secondary">{row.label}</dt>
                      <dd className={`font-medium ${long ? "mt-0.5 leading-snug" : "text-right"} ${row.good === true ? "text-botanical-700" : row.good === false ? "text-terracotta-700" : "text-label-tertiary"}`}>{row.value}</dd>
                    </div>
                  );
                })}
              </dl>
            </div>

            <div className="rounded-[24px] bg-white p-6 ring-1 ring-separator">
              <p className="hp-eyebrow">Research</p>
              <div className="mt-4">
                <EvidenceMeter step={x.evidence.step} label={x.evidence.label} />
              </div>
              {x.evidence.studies.length > 0 && (
                <ul className="mt-4 space-y-2">
                  {x.evidence.studies.slice(0, 4).map((st) => (
                    <li key={st.label} className="text-[13px] leading-snug text-label-secondary">
                      {st.url ? (
                        <a href={st.url} target="_blank" rel="noopener nofollow" className="underline decoration-separator-opaque underline-offset-2 hover:text-label-primary">
                          {st.label}
                        </a>
                      ) : (
                        st.label
                      )}
                      {st.design && <span className="text-label-tertiary"> {st.design}</span>}
                    </li>
                  ))}
                </ul>
              )}
              <a href="/about/review-methodology#research" className="mt-3 inline-block text-[12.5px] text-label-tertiary underline underline-offset-2 hover:text-label-primary">
                How we rate research
              </a>
              {x.tradeoffs.length > 0 && (
                <>
                  <p className="hp-eyebrow mt-5">Trade-offs</p>
                  <ul className="mt-2 space-y-1.5">
                    {x.tradeoffs.map((t) => (
                      <li key={t} className="text-[14px] leading-snug text-label-secondary">
                        {t}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            <div className="rounded-[24px] bg-white p-6 ring-1 ring-separator">
              <p className="hp-eyebrow">What we couldn&apos;t verify</p>
              {x.uncertainties.length > 0 ? (
                <ul className="mt-3 space-y-1.5">
                  {x.uncertainties.map((u) => (
                    <li key={u} className="text-[14px] leading-snug text-label-secondary">
                      {u}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[14px] text-label-secondary">Nothing outstanding in our review.</p>
              )}
              {x.privacy.notes && <p className="mt-4 border-t border-separator pt-3 text-[13px] leading-relaxed text-label-tertiary">{x.privacy.notes}</p>}
              <p className="mt-3 text-[12.5px] text-label-tertiary">
                {x.privacy.source && (
                  <>
                    <a href={x.privacy.source.url} target="_blank" rel="noopener nofollow" className="underline underline-offset-2 hover:text-label-primary">
                      Privacy policy
                    </a>{" "}
                    read {x.privacy.source.checked} ·{" "}
                  </>
                )}
                <a href="/about/review-methodology#privacy" className="underline underline-offset-2 hover:text-label-primary">
                  How we grade privacy
                </a>
              </p>
            </div>
          </div>

          <p className="mt-3 flex items-start gap-3 rounded-[20px] bg-terracotta-50 px-5 py-4 text-[15px] leading-snug text-label-primary ring-1 ring-terracotta-100">
            <Phone aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-600" />
            <span>
              {x.crisisCaveat ? `${x.name} is not for a crisis. ` : "Apps are not for emergencies. "}
              If you are thinking about suicide or in danger, call or text{" "}
              <a href="tel:988" className="font-semibold text-terracotta-800 underline decoration-terracotta-300 underline-offset-4">
                988
              </a>{" "}
              any time.
            </span>
          </p>
        </Section>

        {(related.length > 0 || compare.length > 0) && (
          <Section id="compare" title="Alternatives">
            {related.length > 0 && (
              <ul className="overflow-hidden rounded-[22px] bg-white ring-1 ring-separator">
                {related.map((r) => (
                  <li key={r.slug} className="border-t border-separator first:border-t-0">
                    <Link href={`/tools/${r.slug}`} className="group flex min-h-[64px] items-center gap-4 px-4 py-3.5 sm:px-5">
                      <ProductMonogram slug={r.slug} name={r.name} size={38} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16px] font-semibold text-label-primary group-hover:text-evergreen-800">{r.name}</span>
                        {r.oneLiner && <span className="mt-0.5 block text-[14.5px] leading-snug text-label-secondary">{r.oneLiner}</span>}
                      </span>
                      <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {compare.length > 0 && (
              <div className={related.length > 0 ? "mt-6" : ""}>
                <h3 data-heading="sans" className="text-[14.5px] font-semibold text-label-secondary">
                  Side by side
                </h3>
                <div className="mt-3">
                  <PairList pairs={compare.map((c) => ({ href: c.href, label: `${x.name} vs ${c.name}`, slugs: { [x.name]: x.slug, [c.name]: c.slug } }))} />
                </div>
              </div>
            )}
          </Section>
        )}

        {guide.length > 0 && (
          <section id="full-guide" aria-labelledby="full-guide-title" className="scroll-mt-[136px] border-t border-separator py-12 sm:py-16">
            <h2 id="full-guide-title" className="hp-heading text-[28px] sm:text-[32px]">
              {guide.length > 2 ? "The full guide" : `More about ${x.name}`}
            </h2>
            {guide.length > 2 && <p className="mb-6 mt-2 text-[16px] text-label-secondary">Everything we know about {x.name}, chapter by chapter.</p>}
            <div className={guide.length > 2 ? "" : "mt-6"}>
              <GuideChapters chapters={guide} groupOrder={["About it", "Questions", "Go further"]} subject={x.name} />
            </div>
          </section>
        )}
      </div>
      <SavedTray />
    </div>
  );
}
