import React from "react";
import { ArrowUpRight, Globe, MessageSquare, Phone } from "lucide-react";
import { ParsedContent } from "@/components/ui/parsed-content";
import type { Resource } from "@/lib/types/support-community";

interface Props {
  resource: Resource;
  variant?: "default" | "crisis";
}

/** Records carry more than the Resource type names (chat links, labels). */
type ResourceRecord = Resource & {
  actions?: { chat_url?: string | null; site_url?: string | null };
  labels?: { availability?: string; free?: boolean };
};

const digits = (n: string) => n.replace(/[^\d+]/g, "");
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function ResourceCard({ resource, variant = "default" }: Props) {
  const r = resource as ResourceRecord;
  const phone = resource.phones && resource.phones.length > 0 ? resource.phones[0] : null;
  const hasCall = Boolean(phone && resource.access.includes("hotline"));
  const hasText = Boolean(phone && resource.access.includes("text"));
  const hasChat = resource.access.includes("chat");
  const chatUrl = r.actions?.chat_url || resource.url;
  const is247 = resource.tags.includes("24/7");
  // "Text HOME to 741741": open the message with the keyword already typed.
  const keyword = phone?.label.match(/text\s+([A-Z]{2,})\s+to/i)?.[1];
  const smsHref = phone ? `sms:${digits(phone.number)}${keyword ? `?&body=${encodeURIComponent(keyword)}` : ""}` : "#";

  const handleClick = () => {
    // Analytics
    if (typeof window !== "undefined" && (window as any).gtag) {
      (window as any).gtag("event", "resource_click", {
        event_category: "support_community",
        event_label: resource.name,
        resource_id: resource.id,
        resource_category: resource.category,
      });
    }
  };

  if (variant === "crisis") {
    // One of the national lines, with every way to reach it as a large target.
    const facts = [is247 ? "24/7" : null, resource.cost.includes("free") ? "Free" : null, ...resource.tags.filter((t) => t !== "24/7").map(cap)].filter(Boolean);
    return (
      <article className="flex h-full flex-col rounded-[24px] bg-surface p-5 shadow-subtle ring-1 ring-terracotta-100 sm:p-7">
        <h3 className="hp-heading text-[24px] sm:text-[28px]">{resource.name}</h3>
        {resource.organization && resource.organization !== resource.name && <p className="mt-0.5 text-[14px] text-label-tertiary">{resource.organization}</p>}
        <p className="mt-3 text-[15.5px] leading-relaxed text-label-primary">
          <ParsedContent content={resource.description} />
        </p>
        <div className="mt-auto flex flex-wrap gap-2.5 pt-5">
          {hasCall && phone && (
            <a
              href={`tel:${digits(phone.number)}`}
              onClick={handleClick}
              className="inline-flex min-h-12 flex-1 basis-[136px] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-terracotta-600 px-5 text-[16px] font-semibold text-white transition-colors hover:bg-terracotta-700 sm:flex-none sm:basis-auto"
            >
              <Phone aria-hidden className="h-4 w-4" /> Call {phone.number}
            </a>
          )}
          {hasText && phone && (
            <a
              href={smsHref}
              onClick={handleClick}
              className={`inline-flex min-h-12 flex-1 basis-[136px] items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[16px] font-semibold transition-colors sm:flex-none sm:basis-auto ${
                hasCall ? "bg-surface text-terracotta-800 ring-1 ring-terracotta-200 hover:ring-terracotta-400" : "bg-terracotta-600 text-white hover:bg-terracotta-700"
              }`}
            >
              <MessageSquare aria-hidden className="h-4 w-4" />
              {keyword ? `Text ${keyword} to ${phone.number}` : `Text ${phone.number}`}
            </a>
          )}
          {hasChat && (
            <a
              href={chatUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleClick}
              className="inline-flex min-h-12 flex-1 basis-[136px] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-surface px-5 text-[16px] font-semibold text-terracotta-800 ring-1 ring-terracotta-200 transition-colors hover:ring-terracotta-400 sm:flex-none sm:basis-auto"
            >
              <Globe aria-hidden className="h-4 w-4" /> Chat online
            </a>
          )}
        </div>
        {facts.length > 0 && <p className="mt-4 text-[13px] text-label-tertiary">{facts.join(" · ")}</p>}
      </article>
    );
  }

  // Default card: an organization or a professional directory.
  const facts = [resource.cost.includes("free") ? "Free" : null, ...resource.tags.map(cap)].filter(Boolean);
  return (
    <article className="flex h-full flex-col rounded-[22px] bg-surface p-5 ring-1 ring-separator sm:p-6">
      <h3 className="text-[17px] font-semibold leading-snug text-label-primary">{resource.name}</h3>
      {resource.organization && resource.organization !== resource.name && <p className="mt-0.5 text-[13.5px] text-label-tertiary">{resource.organization}</p>}
      <p className="mt-2 text-[14.5px] leading-relaxed text-label-secondary">
        <ParsedContent content={resource.description} />
      </p>
      {facts.length > 0 && <p className="mt-3 text-[13px] text-label-tertiary">{facts.join(" · ")}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        <a
          href={resource.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleClick}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-evergreen-800 px-4 text-[14px] font-semibold text-white hover:bg-evergreen-900"
        >
          Visit site <ArrowUpRight aria-hidden className="h-4 w-4" />
        </a>
        {hasCall && phone && (
          <a href={`tel:${digits(phone.number)}`} onClick={handleClick} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-surface px-4 text-[14px] font-medium text-label-primary ring-1 ring-separator hover:ring-evergreen-300">
            <Phone aria-hidden className="h-4 w-4" /> Call
          </a>
        )}
        {hasText && phone && (
          <a href={smsHref} onClick={handleClick} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-surface px-4 text-[14px] font-medium text-label-primary ring-1 ring-separator hover:ring-evergreen-300">
            <MessageSquare aria-hidden className="h-4 w-4" /> Text
          </a>
        )}
      </div>
    </article>
  );
}
