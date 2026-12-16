/**
 * A subject area as a place to go: its name, a line about what is inside,
 * how many pages it holds, on a ground in the area's tone with its own wave
 * art, so a set of areas reads as a map rather than a list of cards.
 * The whole tile opens the area; it needs no JavaScript.
 *
 * Server-safe.
 */

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Waves, type WaveTone } from "@/components/illustrations/Waves";
import { TONE_STYLE } from "./tone";

export interface TopicTileProps {
  title: string;
  href: string;
  tone: WaveTone;
  description?: string | null;
  /** e.g. "11 conditions". Only real counts from the records. */
  meta?: string | null;
  seed?: string;
  /** "feature" tiles are taller and set the name larger. */
  size?: "feature" | "standard" | "compact";
  className?: string;
}

export function TopicTile({ title, href, tone, description, meta, seed, size = "standard", className = "" }: TopicTileProps) {
  const t = TONE_STYLE[tone];
  const feature = size === "feature";
  const compact = size === "compact";
  return (
    <Link
      href={href}
      className={`group relative isolate flex flex-col justify-between overflow-hidden rounded-[24px] ${t.ground} ring-1 ring-black/[0.04] transition-[transform,box-shadow] duration-300 [transition-timing-function:var(--hp-ease-default)] hover:-translate-y-0.5 hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
        feature ? "min-h-[176px] p-5 sm:min-h-[228px] sm:p-7" : compact ? "min-h-[104px] p-4 sm:min-h-[150px] sm:p-5" : "min-h-[124px] p-4 sm:min-h-[188px] sm:p-6"
      } ${className}`}
    >
      <Waves
        tone={tone}
        seed={seed ?? title}
        className={`pointer-events-none absolute right-0 top-0 -z-10 opacity-90 transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none [mask-image:linear-gradient(to_right,transparent,black_60%)] ${
          feature ? "h-[58%] w-[82%]" : "h-[46%] w-[78%]"
        }`}
      />
      <span className="block">
        <span className={`hp-heading block max-w-[16ch] ${feature ? "text-[30px] sm:text-[38px]" : compact ? "text-[18px] sm:text-[22px]" : "text-[21px] sm:text-[24px]"}`}>{title}</span>
      </span>
      <span className="mt-4 block">
        {description && (
          <span className={`block max-w-[34ch] text-label-secondary ${feature ? "text-[15.5px] leading-relaxed" : "hidden text-[14px] leading-snug sm:line-clamp-3"}`}>{description}</span>
        )}
        <span className={`flex items-center justify-between gap-3 ${description ? (feature ? "mt-3" : "sm:mt-3") : ""}`}>
          {meta && <span className={`text-[13px] font-medium ${t.ink}`}>{meta}</span>}
          <ArrowRight aria-hidden className={`ml-auto h-4 w-4 shrink-0 ${t.ink} transition-transform group-hover:translate-x-0.5`} />
        </span>
      </span>
    </Link>
  );
}
