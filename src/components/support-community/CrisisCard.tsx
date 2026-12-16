import React from "react";
import { ArrowUpRight, Globe, MessageSquare, Phone } from "lucide-react";
import { ParsedContent } from "@/components/ui/parsed-content";

interface Hotline {
  id: string;
  name: string;
  summary: string;
  categories?: string[];
  labels: {
    free?: boolean;
    availability?: string;
    focus?: string[];
    verified?: boolean;
  };
  org: {
    name: string;
    url?: string | null;
  };
  contacts: Array<{
    region: string;
    channels: {
      call?: Array<{ label: string; value: string | null }>;
      text?: Array<{ label: string; value: string | null }>;
      chat?: Array<{ label: string; value: string | null }>;
      tty?: Array<{ label: string; value: string | null }>;
    };
  }>;
  actions: {
    site_url?: string | null;
    chat_url?: string | null;
    text?: string | null;
    tty?: string | null;
    whatsapp?: string | null;
  };
}

interface Props {
  hotline: Hotline;
}

type Channel = { label: string; value: string | null };

/**
 * What to dial and what to say. "Call 988 then press" with the value "1" is
 * an option on 988 (the Veterans Crisis Line): dial 988, then press 1.
 */
function callTarget(call: Channel): { tel: string; text: string } {
  const option = call.label.match(/call\s+(\d{3,})\s+then\s+press/i);
  if (option && call.value && call.value.trim().length <= 2) return { tel: option[1], text: `Call ${option[1]}, then press ${call.value.trim()}` };
  const value = call.value?.replace(/\s+/g, "") ?? "";
  return { tel: value, text: `${call.label}${call.value && call.value !== "1" ? `: ${call.value}` : ""}` };
}

/** "Text START to" 88788: show the number and have the keyword typed already. */
function textTarget(text: Channel): { sms: string; text: string } {
  const keyword = text.label.match(/^text\s+(\S+)\s+to$/i)?.[1];
  const value = text.value?.replace(/\s+/g, "") ?? "";
  return {
    sms: value ? `sms:${value}${keyword ? `?&body=${encodeURIComponent(keyword)}` : ""}` : "#",
    text: keyword && text.value ? `Text ${keyword} to ${text.value}` : `${text.label}${text.value && !text.label.includes("to") ? `: ${text.value}` : ""}`,
  };
}

/**
 * One specialized line: who it is for, the facts its record states (free,
 * hours, focus), then every way to reach it. Calling is the strongest
 * action; text, chat and the website follow.
 */
export function CrisisCard({ hotline }: Props) {
  const handleClick = (action: string) => {
    // Analytics
    if (typeof window !== "undefined" && (window as any).gtag) {
      (window as any).gtag("event", "crisis_hotline_action", {
        event_category: "crisis",
        event_label: hotline.name,
        hotline_id: hotline.id,
        action_type: action,
      });
    }
  };

  // Extract contact information
  const usContact = hotline.contacts.find((c) => c.region === "US" || c.region === "INTL");
  const callNumbers = usContact?.channels.call?.filter((c) => c.value) || [];
  const textNumbers = usContact?.channels.text?.filter((c) => c.value) || [];
  const hasChat = hotline.actions.chat_url || usContact?.channels.chat?.some((c) => c.value);
  const facts = [hotline.labels.free ? "Free" : null, hotline.labels.availability ?? null, ...(hotline.labels.focus ?? []), hotline.labels.verified ? "Verified" : null].filter(Boolean);

  return (
    <article className="flex h-full flex-col rounded-[22px] bg-surface p-5 ring-1 ring-separator sm:p-6">
      <h3 className="text-[17.5px] font-semibold leading-snug text-label-primary">{hotline.name}</h3>
      {hotline.org.name && hotline.org.name !== hotline.name && <p className="mt-0.5 text-[13.5px] text-label-tertiary">{hotline.org.name}</p>}
      <p className="mt-2 text-[14.5px] leading-relaxed text-label-secondary">
        <ParsedContent content={hotline.summary} />
      </p>
      {facts.length > 0 && <p className="mt-3 text-[13px] text-label-tertiary">{facts.join(" · ")}</p>}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        {callNumbers.map((call, index) => {
          const target = callTarget(call);
          return (
            <a
              key={`call-${index}`}
              href={target.tel ? `tel:${target.tel}` : "#"}
              onClick={() => handleClick("call")}
              aria-label={`${target.text}, ${hotline.name}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-terracotta-600 px-4 text-[14.5px] font-semibold text-white transition-colors hover:bg-terracotta-700"
            >
              <Phone aria-hidden className="h-4 w-4" />
              {target.text}
            </a>
          );
        })}

        {textNumbers.map((text, index) => {
          const target = textTarget(text);
          return (
            <a
              key={`text-${index}`}
              href={target.sms}
              onClick={() => handleClick("text")}
              aria-label={`${target.text}, ${hotline.name}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-[14.5px] font-semibold text-terracotta-800 ring-1 ring-terracotta-200 transition-colors hover:ring-terracotta-400"
            >
              <MessageSquare aria-hidden className="h-4 w-4" />
              {target.text}
            </a>
          );
        })}

        {hasChat && hotline.actions.chat_url && (
          <a
            href={hotline.actions.chat_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => handleClick("chat")}
            aria-label={`Chat with ${hotline.name} online`}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-[14.5px] font-semibold text-terracotta-800 ring-1 ring-terracotta-200 transition-colors hover:ring-terracotta-400"
          >
            <Globe aria-hidden className="h-4 w-4" />
            Chat online
          </a>
        )}

        {hotline.actions.site_url && (
          <a
            href={hotline.actions.site_url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => handleClick("visit_site")}
            className="inline-flex min-h-11 items-center gap-1 px-2 text-[14.5px] font-medium text-label-secondary underline decoration-separator-opaque underline-offset-4 hover:text-label-primary hover:decoration-label-tertiary"
          >
            Website <ArrowUpRight aria-hidden className="h-3.5 w-3.5" />
            <span className="sr-only"> of {hotline.name} (opens in a new tab)</span>
          </a>
        )}
      </div>
    </article>
  );
}
