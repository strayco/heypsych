import { Metadata } from "next";
import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { DirectoryIntro } from "@/components/directory/DirectoryIntro";
import { LearnEntry } from "../_components/learn-index";

export const metadata: Metadata = {
  alternates: { canonical: "/learn/archive" },
  title: "All Articles | Learn",
  description:
    "Browse all mental health education articles. Evidence-based guides on treatments, therapy approaches, medications, and emerging research.",
  openGraph: {
    images: ["/images/og/heypsych.png?v=20261216"],
    title: "All Articles | Learn | HeyPsych",
    description: "Browse all mental health education articles.",
    type: "website",
  },
};

interface Article {
  slug: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  readingTime: number;
  publishedAt: string;
  featured?: boolean;
}

function getArticles(): Article[] {
  const articlesPath = join(process.cwd(), "data/learn");

  try {
    const files = readdirSync(articlesPath).filter((f) => f.endsWith(".json"));

    return files
      .map((file) => {
        const content = JSON.parse(
          readFileSync(join(articlesPath, file), "utf-8")
        );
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

export default function LearnArchive() {
  const articles = getArticles();

  // Grouped by the year they were published, newest first.
  const years = [...new Set(articles.map((a) => (a.publishedAt ? new Date(a.publishedAt).getFullYear() : null)))];

  return (
    <div className="bg-canvas">
      <DirectoryIntro
        title="All articles"
        tone="ochre"
        seed="learn-archive"
        trail={[
          { label: "Understand", href: "/conditions" },
          { label: "Learn", href: "/learn" },
        ]}
        current="All articles"
        description={`Every guide and research explainer on HeyPsych, newest first: ${articles.length} articles.`}
        compact
      />
      <div className="mx-auto max-w-[1320px] px-5 pb-20 sm:px-8">
        {years.map((year) => {
          const inYear = articles.filter((a) => (a.publishedAt ? new Date(a.publishedAt).getFullYear() : null) === year);
          return (
            <section key={year ?? "undated"} aria-labelledby={`year-${year ?? "undated"}`} className="mt-4 first:mt-0 [&+section]:mt-14">
              <h2 id={`year-${year ?? "undated"}`} className="hp-heading text-[28px] text-label-tertiary sm:text-[34px]">
                {year ?? "Undated"}
              </h2>
              <div className="mt-4 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
                {inYear.map((article) => (
                  <LearnEntry key={article.slug} article={article} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
