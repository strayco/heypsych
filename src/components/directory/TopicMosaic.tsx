/**
 * Condition topics as a composition rather than a grid of identical cards:
 * the featured topics as illustrated tiles of different sizes, each on its
 * own palette with its own picture, then every other topic as a quiet row
 * with a small crop of its picture. Every topic is a link in the HTML; only
 * real counts from the records are shown.
 *
 * Server-safe.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ConditionTopic } from "./condition-topics";
import { SubjectArt } from "./SubjectArt";

export interface CountedTopic extends ConditionTopic {
  count: number;
}

const noun = (n: number) => `${n} ${n === 1 ? "condition" : "conditions"}`;

/** Where each featured tile sits from a laptop up: one large, two wide, three small. */
const PLACES = ["lg:col-span-7 lg:row-span-2", "lg:col-span-5", "lg:col-span-5", "lg:col-span-4", "lg:col-span-4", "lg:col-span-4"];

function Tile({ topic, index, total }: { topic: CountedTopic; index: number; total: number }) {
  const large = index === 0;
  // An odd one out at the end of a two-column grid takes the whole row.
  const last = index === total - 1 && (total - 1) % 2 === 1 ? "col-span-2 lg:col-span-4" : "";
  const { ground, ink } = topic.subject.palette;
  return (
    <li className={`${large ? "col-span-2" : last || "col-span-1"} ${PLACES[index] ?? "lg:col-span-4"}`}>
      <Link
        href={topic.href}
        className={`group relative isolate flex h-full overflow-hidden rounded-[26px] ring-1 ring-black/[0.05] transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
          large ? "min-h-[210px] sm:min-h-[300px] lg:min-h-[468px]" : last ? "min-h-[150px] sm:min-h-[210px]" : "flex-col sm:block sm:min-h-[210px]"
        }`}
        style={{ background: ground }}
      >
        <SubjectArt
          id={topic.subject.illustration}
          ground={ground}
          className={
            large
              ? "absolute inset-y-0 right-0 -z-10 w-[42%] sm:w-[46%] lg:w-[50%]"
              : last
                ? "absolute inset-y-0 right-0 -z-10 w-[42%]"
                : "h-24 w-full shrink-0 sm:absolute sm:inset-y-0 sm:right-0 sm:-z-10 sm:h-auto sm:w-[44%]"
          }
          sizes={large ? "(min-width: 1024px) 380px, 46vw" : "(min-width: 1024px) 240px, 50vw"}
        />
        {/* The ground runs into the picture, so words never sit on a hard edge. */}
        <span aria-hidden className={`pointer-events-none absolute inset-y-0 -z-10 hidden w-24 sm:block ${large ? "right-[42%] sm:right-[46%] lg:right-[50%]" : last ? "right-[42%]" : "right-[44%]"}`} style={{ background: `linear-gradient(to right, ${ground}, transparent)`, transform: "translateX(100%)" }} />
        <span className={`relative flex flex-col justify-between ${large ? "w-[62%] p-5 sm:w-[56%] sm:p-8 lg:w-[52%] lg:p-10" : last ? "w-[60%] p-5 sm:p-6" : "flex-1 p-4 sm:w-[58%] sm:p-6"}`}>
          <span className="block">
            <span className={`block ${large ? "hp-title" : "font-display text-[19px] font-semibold leading-tight tracking-[-0.016em] sm:text-[26px]"}`} style={{ color: ink }}>
              {topic.short}
            </span>
            <span className={`mt-2.5 text-[14.5px] leading-snug text-label-secondary sm:text-[15px] ${large ? "block max-w-[24ch] lg:text-[16.5px]" : "hidden sm:block"}`}>{topic.line}</span>
          </span>
          <span className="mt-4 flex items-center gap-2 text-[13.5px] font-medium" style={{ color: ink }}>
            {noun(topic.count)}
            <ArrowRight aria-hidden className="h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
          </span>
        </span>
      </Link>
    </li>
  );
}

export function TopicMosaic({ featured, others, othersTitle = "More topics" }: { featured: CountedTopic[]; others: CountedTopic[]; othersTitle?: string }) {
  return (
    <div>
      {featured.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-12 lg:grid-rows-[repeat(2,minmax(222px,auto))_auto]">
          {featured.map((t, i) => (
            <Tile key={t.category} topic={t} index={i} total={featured.length} />
          ))}
        </ul>
      )}
      {others.length > 0 && (
        <div className="mt-12 sm:mt-16">
          <h3 className="hp-heading">{othersTitle}</h3>
          <ul className="mt-5 grid grid-cols-2 gap-x-5 border-t border-separator sm:gap-x-8 lg:grid-cols-3">
            {others.map((t) => (
              <li key={t.category} className="border-b border-separator">
                <Link href={t.href} className="group flex min-h-16 items-center gap-3.5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:items-start sm:gap-4 sm:py-4">
                  <SubjectArt id={t.subject.illustration} ground={t.subject.palette.ground} className="h-11 w-11 shrink-0 rounded-[14px] sm:h-14 sm:w-14 sm:rounded-[16px]" sizes="56px" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15.5px] font-semibold leading-snug text-label-primary group-hover:text-evergreen-800 sm:text-[17px]">{t.short}</span>
                    <span className="mt-0.5 hidden text-[14px] leading-snug text-label-secondary sm:block">{t.line}</span>
                    <span className="hp-figures mt-1 block text-[13px] text-label-tertiary">{noun(t.count)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
