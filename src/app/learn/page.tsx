import { Metadata } from "next";
import Link from "next/link";
import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { ArrowRight } from "lucide-react";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { Illustration } from "@/components/illustrations/Illustration";
import { TONE_STYLE } from "@/components/directory/tone";
import { KindLabel, LEARN_KINDS, LearnEntry, type LearnArticle } from "./_components/learn-index";

export const metadata: Metadata = {
  alternates: { canonical: "/learn" },
  title: "Learn | Mental Health Education & Research",
  description:
    "Evidence-based mental health education. Latest research on treatments, therapy approaches, medications, and emerging science like GLP-1 for addiction and AI in therapy.",
  keywords: [
    "mental health education",
    "therapy research",
    "medication guides",
    "GLP-1 addiction",
    "AI therapy",
    "mental health articles",
    "depression treatment research",
    "anxiety therapy guide",
  ],
  openGraph: {
    images: ["/images/og/heypsych.png?v=20261216"],
    title: "Learn | Mental Health Education",
    description: "Evidence-based mental health education and latest research.",
    type: "website",
  },
};

function getArticles(): LearnArticle[] {
  const articlesPath = join(process.cwd(), "data/learn");

  try {
    const files = readdirSync(articlesPath).filter((f) => f.endsWith(".json"));

    return files
      .map((file) => {
        const content = JSON.parse(readFileSync(join(articlesPath, file), "utf-8"));
        return {
          slug: content.slug,
          title: content.title,
          description: content.description,
          category: content.category,
          tags: content.tags || [],
          readingTime: content.readingTime || 5,
          publishedAt: content.publishedAt,
          featured: content.featured,
        };
      })
      .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  } catch {
    return [];
  }
}

interface PageProps {
  searchParams: Promise<{ category?: string }>;
}

/**
 * Learn: short guides and research explained. Kinds of article are real
 * links (the list is filtered on the server), the newest featured piece
 * leads, and the rest read as an index of titles rather than a wall of
 * identical boxes.
 */
export default async function LearnHub({ searchParams }: PageProps) {
  const { category: activeCategory } = await searchParams;
  const allArticles = getArticles();
  const active = activeCategory && LEARN_KINDS[activeCategory] ? activeCategory : null;

  // Filter by category if one is selected
  const articles = active ? allArticles.filter((a) => a.category === active) : allArticles;

  const featured = active ? [] : allArticles.filter((a) => a.featured).slice(0, 3);
  const recent = active ? articles : articles.filter((a) => !a.featured).slice(0, 12);
  const [lead, ...alsoFeatured] = featured;

  const kinds = Object.entries(LEARN_KINDS);
  const pill = (on: boolean) =>
    `inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
      on ? "bg-evergreen-800 text-white" : "bg-surface text-label-primary ring-1 ring-separator hover:ring-evergreen-300"
    }`;

  return (
    <div className="bg-canvas">
      <DirectoryIntro
        title={active ? LEARN_KINDS[active].label : "Learn"}
        tone="ochre"
        seed="learn"
        trail={active ? [{ label: "Understand", href: "/conditions" }, { label: "Learn", href: "/learn" }] : [{ label: "Understand", href: "/conditions" }]}
        description="Short, plain-language guides to mental health, from how therapy works to what new research actually shows."
        compact
      >
        <nav aria-label="Kinds of article">
          <ul className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
            <li>
              <Link href="/learn" aria-current={!active ? "page" : undefined} className={pill(!active)}>
                All <span className={`tabular-nums ${!active ? "text-white/70" : "text-label-tertiary"}`}>{allArticles.length}</span>
              </Link>
            </li>
            {kinds.map(([key, kind]) => {
              const count = allArticles.filter((a) => a.category === key).length;
              const on = active === key;
              return (
                <li key={key}>
                  <Link href={`/learn?category=${key}`} aria-current={on ? "page" : undefined} className={pill(on)}>
                    {!on && <span aria-hidden className={`h-2 w-2 rounded-full ${TONE_STYLE[kind.tone].dot}`} />}
                    {kind.label}
                    <span className={`tabular-nums ${on ? "text-white/70" : "text-label-tertiary"}`}>{count}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </DirectoryIntro>

      <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
        {/* Featured --------------------------------------------------------------- */}
        {lead && (
          <section aria-labelledby="featured-title">
            <h2 id="featured-title" className="sr-only">
              Featured
            </h2>
            <div className="grid gap-3 sm:gap-4 lg:grid-cols-12">
              <article className="group relative isolate overflow-hidden rounded-[30px] bg-caution-50 p-6 ring-1 ring-black/[0.04] focus-within:ring-2 focus-within:ring-accent sm:p-9 lg:col-span-7 lg:row-span-2">
                <Illustration id="learn" priority className="absolute bottom-0 right-0 -z-10 hidden h-[60%] w-auto max-w-none opacity-90 [mask-image:linear-gradient(to_left,black_50%,transparent)] sm:block" sizes="(min-width: 1024px) 30vw, 60vw" />
                <div className="flex h-full flex-col sm:max-w-[54%]">
                  <KindLabel category={lead.category} />
                  <h3 className="hp-title mt-3 text-[30px] sm:text-[40px]">
                    <Link href={`/learn/${lead.slug}`} className="after:absolute after:inset-0 after:-z-10 after:content-[''] focus-visible:outline-none">
                      {lead.title}
                    </Link>
                  </h3>
                  <p className="mt-4 text-[16.5px] leading-relaxed text-label-secondary">{lead.description}</p>
                  <p className="mt-6 flex items-center gap-2 text-[14px] font-semibold text-evergreen-800 sm:mt-auto sm:pt-8">
                    Read · {lead.readingTime} min <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </p>
                </div>
              </article>
              {alsoFeatured.map((article) => (
                <article key={article.slug} className="group relative rounded-[26px] bg-surface p-6 ring-1 ring-separator transition-shadow focus-within:ring-2 focus-within:ring-accent hover:shadow-elevated sm:p-7 lg:col-span-5">
                  <KindLabel category={article.category} />
                  <h3 className="hp-heading mt-2.5 text-[23px] sm:text-[26px]">
                    <Link href={`/learn/${article.slug}`} className="after:absolute after:inset-0 after:content-[''] group-hover:text-evergreen-800 focus-visible:outline-none">
                      {article.title}
                    </Link>
                  </h3>
                  <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-label-secondary">{article.description}</p>
                  <p className="mt-4 text-[13px] text-label-tertiary">{article.readingTime} min read</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Latest, or everything in one kind --------------------------------------- */}
        <section aria-labelledby="latest-title" className={lead ? "mt-16 sm:mt-20" : ""}>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="latest-title" className="hp-heading text-[28px] sm:text-[34px]">
              {active ? `${articles.length} ${articles.length === 1 ? "article" : "articles"}` : "Latest"}
            </h2>
            {active && (
              <Link href="/learn" className="inline-flex min-h-10 items-center text-[14.5px] font-medium text-evergreen-700 underline decoration-evergreen-200 underline-offset-4 hover:decoration-evergreen-700">
                All articles
              </Link>
            )}
          </div>
          <div className="mt-4 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((article) => (
              <LearnEntry key={article.slug} article={article} />
            ))}
          </div>

          {!active && allArticles.length > 15 && (
            <div className="mt-12 flex justify-center">
              <Link
                href="/learn/archive"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-surface px-6 text-[15px] font-semibold text-label-primary ring-1 ring-separator-opaque transition-shadow hover:shadow-elevated"
              >
                View all {allArticles.length} articles
                <ArrowRight aria-hidden className="h-4 w-4" />
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
