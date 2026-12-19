/**
 * Article experience
 *
 * The editorial reading page for /learn articles and Knowledge Hub
 * resources: the reference header (breadcrumb, the subject's picture), a
 * serif title and standfirst, reading time and byline, key takeaways when
 * the record has them, in-article contents beside a ~68ch measure, pull
 * quotes and sources from the record. It ends the way every patient page
 * does: one line naming what the guide mentions (each a link to its page)
 * and one journey band with the natural next stages (the condition, its
 * screener, finding care, or another guide), never a menu of everything and
 * never a second copy of the same links.
 */

import Link from "next/link";
import { Illustration } from "@/components/illustrations/Illustration";
import { flagshipIllustration } from "@/lib/illustrations/subjects";
import { Breadcrumbs } from "@/components/directory/DirectoryIntro";
import type { ArticleBlock, ArticleLink, ArticleView } from "@/domains/articles/experience/model";
import { JourneyNext, type JourneyStep } from "@/components/care/JourneyNext";
import { ArticleContents } from "./ArticleContents";

export interface ArticleReviewer {
  name: string;
  credentials: string | null;
}

function formatDate(value: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

const CALLOUT_TONE: Record<"info" | "warning" | "tip", { box: string; label: string }> = {
  info: { box: "bg-sky-50 ring-sky-100", label: "Good to know" },
  warning: { box: "bg-caution-50 ring-caution-100", label: "Important" },
  tip: { box: "bg-botanical-50 ring-botanical-100", label: "Tip" },
};

function Block({ block }: { block: ArticleBlock }) {
  switch (block.kind) {
    case "h2":
      return (
        <h2 id={block.id} className="hp-heading mb-4 mt-14 scroll-mt-28 text-[28px] first:mt-0 sm:text-[32px]">
          {block.text}
        </h2>
      );
    case "h3":
      return <h3 className="text-label-primary mt-8 mb-2 text-[19px] leading-snug font-semibold">{block.text}</h3>;
    case "p":
      return <p className="text-label-primary mb-5 text-[18px] leading-[1.7]">{block.text}</p>;
    case "list":
      return (
        <ul className="mb-6 space-y-2.5">
          {block.items.map((item, i) => (
            <li key={i} className="text-label-primary flex gap-3 text-[18px] leading-[1.6]">
              <span aria-hidden="true" className="mt-[0.7em] h-1.5 w-1.5 shrink-0 rounded-full bg-evergreen-600" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      );
    case "quote":
      return (
        <figure className="my-10 border-l-2 border-evergreen-600 pl-6">
          <blockquote className="font-display text-label-primary text-[24px] leading-snug tracking-[-0.01em] sm:text-[27px]">“{block.text}”</blockquote>
          {block.cite && <figcaption className="text-label-secondary mt-3 text-[14px]">— {block.cite}</figcaption>}
        </figure>
      );
    case "callout": {
      const tone = CALLOUT_TONE[block.tone] ?? CALLOUT_TONE.info;
      return (
        <aside className={`my-8 rounded-[22px] p-5 ring-1 sm:p-6 ${tone.box}`}>
          <p className="text-label-secondary mb-1.5 text-[12px] font-semibold tracking-[0.06em] uppercase">{tone.label}</p>
          <p className="text-label-primary text-[17px] leading-relaxed">{block.text}</p>
        </aside>
      );
    }
    case "study":
      return (
        <aside className="my-8 rounded-[22px] bg-surface p-5 ring-1 ring-separator sm:p-6">
          <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-sky-800">What the research found</p>
          <p className="text-label-primary text-[17px] leading-relaxed">{block.text}</p>
          {block.cite && (
            <p className="text-label-secondary mt-3 text-[14px]">
              Source:{" "}
              {block.url ? (
                <a href={block.url} target="_blank" rel="noopener noreferrer" className="hover:text-label-primary underline underline-offset-2">
                  {block.cite}
                </a>
              ) : (
                block.cite
              )}
            </p>
          )}
        </aside>
      );
  }
}

/** A screener or rating scale among a guide's resources (PHQ-9, GAD-7, ASRS…), as opposed to an app or a line. */
const SCREENER = /screener|scale|questionnaire|inventory|\b(PHQ|GAD|PCL|MADRS|Y-?BOCS|MDQ|DAST|AUDIT|ASRS|ASSIST)\b/i;

/**
 * The natural next stages after a guide, from what it links to: the condition
 * it is about, its screener, finding care; another guide or a treatment when
 * the guide has no condition or screener. At most three, finding care always.
 */
function journeyFrom(related: ArticleView["related"]): JourneyStep[] {
  const condition = related.conditions[0];
  const screener = related.resources.find((r) => SCREENER.test(`${r.label} ${r.href}`));
  const treatment = related.treatments[0];
  const article = related.articles[0];
  const steps: JourneyStep[] = [];
  if (condition) steps.push({ stage: "understand", title: condition.label, line: "Signs, how it is assessed, treatment and finding care.", href: condition.href });
  if (screener) steps.push({ stage: "assess", title: screener.label, line: "A short questionnaire to bring to an appointment. It does not diagnose.", href: screener.href });
  if (steps.length < 2 && treatment) steps.push({ stage: "treatment", title: treatment.label, line: "What it is, how it works and what to expect.", href: treatment.href });
  steps.push({ stage: "care", title: "Who can help", line: "What each kind of help does, and where to start.", href: "/find-support" });
  if (steps.length < 3 && article) steps.push({ stage: "learning", title: article.label, line: "Another HeyPsych guide.", href: article.href });
  return steps.slice(0, 3);
}

export function ArticleExperience({
  article: x,
  back,
  kicker,
  reviewer,
}: {
  article: ArticleView;
  back: { href: string; label: string };
  kicker: string | null;
  reviewer: ArticleReviewer | null;
}) {
  const date = formatDate(x.updated ?? x.published);
  const reviewed = formatDate(x.reviewed);
  // The picture of the first condition the guide is about, when it has one of its own; otherwise the guides' scene.
  const art = x.related.conditions.map((c) => flagshipIllustration(c.href.split("/").pop())).find((id) => id !== null) ?? "learn";

  const steps = journeyFrom(x.related);
  // Everything the guide mentions, once, as plain links; whatever the journey band already offers is not repeated.
  const offered = new Set(steps.map((st) => st.href));
  const mentioned: ArticleLink[] = [...x.related.conditions, ...x.related.treatments, ...x.related.resources].filter((l) => !offered.has(l.href));

  return (
    <div className="bg-canvas">
      {/* Opening ---------------------------------------------------------- */}
      <header className="relative isolate overflow-hidden">
        <div className="relative mx-auto max-w-[1320px] px-5 pb-10 pt-6 sm:px-8 sm:pt-8">
          <div aria-hidden className="absolute right-8 top-8 -z-10 hidden aspect-[4/3] w-[min(34%,440px)] overflow-hidden rounded-[28px] lg:block">
            <Illustration id={art} priority className="h-full w-full object-cover" sizes="440px" />
          </div>
          <Breadcrumbs trail={[{ label: "Understand", href: "/conditions" }, back]} />
          {kicker && <p className="mt-6 text-[14px] font-semibold text-caution-800">{kicker}</p>}
          <h1 className={`hp-title max-w-[22ch] lg:max-w-[min(22ch,58%)] ${kicker ? "mt-3" : "mt-6"}`}>{x.title}</h1>
          {x.standfirst && <p className="mt-5 max-w-[62ch] text-[19px] leading-relaxed text-label-primary sm:text-[21px] lg:max-w-[58%]">{x.standfirst}</p>}

          <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-label-secondary">
            <span>{x.minutes} min read</span>
            {date && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {x.updated ? "Updated " : ""}
                  <time dateTime={x.updated ?? x.published ?? undefined}>{date}</time>
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>By {x.author ?? "the HeyPsych editorial team"}</span>
          </p>
          {reviewer && (
            <p className="mt-1.5 text-[14px] text-label-secondary">
              <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-botanical-500 align-middle" aria-hidden="true" />
              Medically reviewed by {reviewer.name}
              {reviewer.credentials ? `, ${reviewer.credentials}` : ""}
              {reviewed ? ` · ${reviewed}` : ""}
            </p>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        {x.takeaways.length > 0 && (
          <section aria-labelledby="takeaways-title" className="mb-12 max-w-[68ch] rounded-[24px] bg-ivory p-6 sm:p-7 lg:ml-[256px]">
            <h2 id="takeaways-title" data-heading="sans" className="text-[15px] font-semibold text-caution-800">
              Key takeaways
            </h2>
            <ul className="mt-4 space-y-3">
              {x.takeaways.map((t) => (
                <li key={t} className="text-label-primary flex gap-3 text-[17px] leading-snug">
                  <span aria-hidden="true" className="font-semibold text-evergreen-700">✓</span>
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="lg:grid lg:grid-cols-[220px_minmax(0,68ch)] lg:gap-9">
          <div className="hp-article-contents lg:sticky lg:top-24 lg:self-start">
            <ArticleContents items={x.contents} />
          </div>

          <article className="min-w-0 pb-6">
            {x.blocks.map((block, i) => (
              <Block key={i} block={block} />
            ))}

            {x.references.length > 0 && (
              <details className="border-separator group mt-12 border-t pt-6">
                <summary className="text-label-primary cursor-pointer list-none text-[17px] font-medium [&::-webkit-details-marker]:hidden">
                  Sources <span className="text-label-tertiary">· {x.references.length}</span>
                  <span aria-hidden="true" className="text-label-tertiary ml-2 inline-block transition-transform group-open:rotate-90">›</span>
                </summary>
                <ol className="mt-4 space-y-2">
                  {x.references.map((r, i) => (
                    <li key={i} className="text-label-secondary text-[15px] leading-snug">
                      {r.url ? (
                        <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-label-primary hover:text-accent underline underline-offset-2">
                          {r.title}
                        </a>
                      ) : (
                        <span className="text-label-primary">{r.title}</span>
                      )}
                      {r.source && <> · {r.source}</>}
                    </li>
                  ))}
                </ol>
              </details>
            )}
          </article>
        </div>

        {/* Mentioned, then where to go from here ----------------------------- */}
        <div className="lg:ml-[256px] lg:max-w-[68ch]">
          {mentioned.length > 0 && (
            <section aria-labelledby="mentioned-title" className="border-t border-separator py-8">
              <h2 id="mentioned-title" data-heading="sans" className="text-[15px] font-semibold text-label-secondary">
                Mentioned in this guide
              </h2>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[16px] leading-relaxed">
                {mentioned.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="hp-link font-medium">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <JourneyNext id="guide-next" title="Next steps" steps={steps} layout="list" />

          <footer className="mb-16 mt-4 border-t border-separator pt-6">
            <p className="text-[14.5px] text-label-secondary">
              In crisis or thinking about suicide?{" "}
              <a href="tel:988" className="font-semibold text-terracotta-800 underline decoration-terracotta-200 underline-offset-4 hover:decoration-terracotta-700">
                Call or text 988
              </a>{" "}
              (US), any time.
            </p>
            <p className="mt-3 text-[13px] leading-relaxed text-label-tertiary">
              Educational information, not medical advice. Talk with a qualified clinician before starting, stopping or changing any treatment.
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
