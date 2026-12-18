/**
 * Urgent help on Find care pages: calm, but impossible to miss, and first.
 *
 * Server-rendered, plain links (tel:, sms:, the Lifeline's chat page), so it
 * works without JavaScript and asks nothing first. Numbers come from the
 * crisis records through `urgentLinesFrom` (which falls back to the
 * contract's hardcoded lines). Two forms: the band that opens a page, and a
 * single line for catalog pages, where an app is never the answer to a crisis.
 */

import Link from "next/link";
import { ArrowRight, MessageCircle, MessageSquare, Phone } from "lucide-react";
import type { UrgentLines } from "@/domains/patient-support/urgent-lines";

export const CRISIS_PAGE = "/resources/support-community/immediate-crisis";

const solid =
  "inline-flex min-h-12 flex-1 basis-[8.5rem] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-terracotta-600 px-5 text-[16px] font-semibold text-white transition-colors hover:bg-terracotta-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-700 focus-visible:ring-offset-2 focus-visible:ring-offset-terracotta-50 sm:flex-none";
const outline =
  "inline-flex min-h-12 flex-1 basis-[8.5rem] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-white px-5 text-[16px] font-semibold text-terracotta-800 ring-1 ring-terracotta-200 transition-shadow hover:ring-terracotta-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta-700 sm:flex-none";
const quiet = "font-semibold text-terracotta-800 underline decoration-terracotta-300 underline-offset-4 hover:decoration-terracotta-700";

function smsHref(number: string, keyword: string | null): string {
  return `sms:${number}${keyword ? `?&body=${encodeURIComponent(keyword)}` : ""}`;
}

export function UrgentHelp({ lines, headingLevel = 2 }: { lines: UrgentLines; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? "h2" : "h3";
  const { lifeline, textLine } = lines;
  return (
    <aside aria-labelledby="urgent-help-title" className="rounded-[28px] bg-terracotta-50 px-5 py-6 ring-1 ring-terracotta-100 sm:px-8 sm:py-7">
      <div className="lg:flex lg:items-center lg:justify-between lg:gap-12">
        <div className="max-w-[40rem]">
          <H id="urgent-help-title" className="hp-heading">
            Help right now
          </H>
          <p className="mt-2 text-[16px] leading-relaxed text-label-primary">
            If you&rsquo;re thinking about suicide, or worried you might hurt yourself or someone else, a trained crisis counselor can talk with you now. Free and confidential, 24/7 in&nbsp;the&nbsp;US.
          </p>
        </div>
        <div className="mt-5 flex flex-wrap gap-2.5 lg:mt-0 lg:shrink-0 lg:flex-nowrap">
          <a href={`tel:${lifeline.call}`} className={solid} aria-label={`Call ${lifeline.call}, ${lifeline.name}`}>
            <Phone aria-hidden className="h-4 w-4" /> Call {lifeline.call}
          </a>
          {lifeline.text && (
            <a href={smsHref(lifeline.text, null)} className={outline} aria-label={`Text ${lifeline.text}, ${lifeline.name}`}>
              <MessageSquare aria-hidden className="h-4 w-4" /> Text {lifeline.text}
            </a>
          )}
          {lifeline.chatUrl && (
            <a href={lifeline.chatUrl} target="_blank" rel="noopener noreferrer" className={outline}>
              <MessageCircle aria-hidden className="h-4 w-4" /> Chat online
              <span className="sr-only"> with the {lifeline.name} (opens in a new tab)</span>
            </a>
          )}
        </div>
      </div>
      <p className="mt-5 border-t border-terracotta-100 pt-4 text-[14.5px] leading-relaxed text-label-secondary">
        {textLine && (
          <>
            Or text{" "}
            <a href={smsHref(textLine.number, textLine.keyword)} className={quiet}>
              {textLine.keyword ? `${textLine.keyword} to ${textLine.number}` : textLine.number}
            </a>{" "}
            ({textLine.name}).{" "}
          </>
        )}
        In immediate danger, call{" "}
        <a href="tel:911" className={quiet}>
          911
        </a>
        .{" "}
        <Link href={CRISIS_PAGE} className={`${quiet} inline-flex items-center gap-1 whitespace-nowrap`}>
          Other crisis lines <ArrowRight aria-hidden className="h-3.5 w-3.5" />
        </Link>
      </p>
    </aside>
  );
}

/** One quiet line for catalog pages: apps are not for emergencies. */
export function UrgentLine({ lines, lead = "Apps are not for emergencies." }: { lines: UrgentLines; lead?: string }) {
  return (
    <aside aria-label="Crisis support" className="flex flex-col gap-1.5 rounded-[20px] bg-terracotta-50 px-5 py-3.5 ring-1 ring-terracotta-100 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <p className="flex items-start gap-3 text-[15px] leading-snug text-label-primary">
        <Phone aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-600" />
        <span>
          {lead ? `${lead} ` : ""}In crisis or thinking about suicide? Call or text{" "}
          <a href={`tel:${lines.lifeline.call}`} className={quiet}>
            {lines.lifeline.call}
          </a>
          , any time.
        </span>
      </p>
      <Link href={CRISIS_PAGE} className="inline-flex min-h-[40px] shrink-0 items-center gap-1 pl-7 text-[14px] font-medium text-terracotta-800 hover:underline sm:pl-0">
        Other crisis lines <ArrowRight aria-hidden className="h-4 w-4" />
      </Link>
    </aside>
  );
}
