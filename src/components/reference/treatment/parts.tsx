/**
 * Small shared parts of a treatment reference: the panel frame (one heading,
 * a short explanation, the visual, one next step), sub-block headings, the
 * next-step links, and record text with its links.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ParsedContent } from "@/components/ui/parsed-content";
import { pruneDeadLinkTokens } from "@/lib/linking/live-paths";

/**
 * A pathway's panel. On a phone the row that opened it already names it, so
 * the heading is there for screen readers and the outline only; on a wide
 * screen it titles the panel beside the rows.
 */
export function Panel({ title, intro, children, next }: { title: string; intro?: React.ReactNode; children: React.ReactNode; next?: React.ReactNode }) {
  return (
    <div>
      <div className="max-w-[44rem]">
        <h2 className="hp-heading max-lg:sr-only">{title}</h2>
        {intro && <p className="text-[17px] leading-relaxed text-label-secondary lg:mt-3 lg:text-[18px]">{intro}</p>}
      </div>
      <div className={intro ? "mt-7 lg:mt-8" : "mt-1 lg:mt-7"}>{children}</div>
      {next && <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-2 border-t border-separator pt-5">{next}</div>}
    </div>
  );
}

/** A heading inside a panel (h3), in the interface face. */
export function Sub({ children, className = "", id }: { children: React.ReactNode; className?: string; id?: string }) {
  return (
    <h3 id={id} data-heading="sans" className={`hp-subheading ${className}`}>
      {children}
    </h3>
  );
}

export function NextLink({ href, children, primary = false }: { href: string; children: React.ReactNode; primary?: boolean }) {
  if (primary) {
    return (
      <Link
        href={href}
        className="inline-flex min-h-12 items-center gap-2 rounded-full bg-evergreen-800 px-6 text-[15.5px] font-semibold text-white transition-colors hover:bg-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        {children} <ArrowRight aria-hidden className="h-4 w-4" />
      </Link>
    );
  }
  return (
    <Link href={href} className="group inline-flex min-h-11 items-center gap-1.5 text-[15.5px] font-semibold text-evergreen-700 hover:text-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
      {children}
      <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </Link>
  );
}

/** An in-page link to another pathway (#risks): the guide opens it. */
export function PathLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <a href={`#${to}`} className="group inline-flex min-h-11 items-center gap-1.5 text-[15.5px] font-semibold text-evergreen-700 hover:text-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
      {children}
      <ArrowRight aria-hidden className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </a>
  );
}

/** Record text with its `{link:…}` tokens as links, dead ones as plain words. */
export function RecordText({ text, className }: { text: string; className?: string }) {
  return <ParsedContent content={pruneDeadLinkTokens(text)} className={className} linkClassName="hp-link" />;
}

/** A plain list with quiet markers, for record items. */
export function Items({ items, tone = "neutral", columns = false }: { items: string[]; tone?: "neutral" | "urgent" | "calm"; columns?: boolean }) {
  if (items.length === 0) return null;
  const dot = tone === "urgent" ? "bg-terracotta-500" : tone === "calm" ? "bg-botanical-500" : "bg-label-quaternary";
  return (
    <ul className={`mt-3 grid gap-y-2.5 ${columns ? "gap-x-10 sm:grid-cols-2" : ""}`}>
      {items.map((item) => (
        <li key={item} className="flex gap-3 text-[16px] leading-relaxed text-label-primary">
          <span aria-hidden className={`mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
