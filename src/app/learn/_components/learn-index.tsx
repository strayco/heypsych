/**
 * The pieces of the Learn hub and its archive: what each kind of article is
 * called and its colour, and an article as an entry in an editorial index
 * (kind, title, one line, reading time) rather than a boxed card.
 */

import Link from "next/link";
import type { WaveTone } from "@/components/illustrations/Waves";
import { TONE_STYLE } from "@/components/directory/tone";

export interface LearnArticle {
  slug: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  readingTime: number;
  publishedAt: string;
  featured?: boolean;
}

export const LEARN_KINDS: Record<string, { label: string; tone: WaveTone }> = {
  "emerging-science": { label: "Emerging science", tone: "mist" },
  "treatment-guides": { label: "Treatment guides", tone: "sky" },
  "therapy-explained": { label: "Therapy explained", tone: "sage" },
  "research-digest": { label: "Research digest", tone: "ochre" },
  "condition-guides": { label: "Conditions", tone: "terracotta" },
  "self-help": { label: "Self-help", tone: "sage" },
};

export function KindLabel({ category, className = "" }: { category: string; className?: string }) {
  const kind = LEARN_KINDS[category];
  if (!kind) return null;
  const t = TONE_STYLE[kind.tone];
  return (
    <span className={`inline-flex items-center gap-2 text-[12.5px] font-semibold uppercase tracking-[0.08em] ${t.ink} ${className}`}>
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />
      {kind.label}
    </span>
  );
}

export function LearnEntry({ article, headingLevel = "h3" }: { article: LearnArticle; headingLevel?: "h2" | "h3" }) {
  const Heading = headingLevel;
  return (
    <article className="group relative rounded-sm border-t border-separator pb-2 pt-5 focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-4 focus-within:ring-offset-canvas">
      <KindLabel category={article.category} />
      <Heading className="hp-heading mt-2 text-[21px] sm:text-[23px]">
        <Link href={`/learn/${article.slug}`} className="decoration-evergreen-300 underline-offset-4 after:absolute after:inset-0 after:content-[''] group-hover:text-evergreen-800 group-hover:underline focus-visible:outline-none">
          {article.title}
        </Link>
      </Heading>
      <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-label-secondary">{article.description}</p>
      <p className="mt-3 text-[13px] text-label-tertiary">{article.readingTime} min read</p>
    </article>
  );
}
