import React, { useState } from "react";
import { ChevronDown, Globe2 } from "lucide-react";
import { CrisisCard } from "./CrisisCard";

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
  hotlines: Hotline[];
}

export function InternationalToggle({ hotlines }: Props) {
  const [isExpanded, setIsExpanded] = useState(false);

  const toggleExpanded = () => {
    setIsExpanded(!isExpanded);

    // Analytics
    if (typeof window !== "undefined" && (window as any).gtag) {
      (window as any).gtag("event", "international_toggle", {
        event_category: "crisis",
        event_label: isExpanded ? "collapse" : "expand",
      });
    }
  };

  if (hotlines.length === 0) {
    return null;
  }

  return (
    <div>
      <button
        type="button"
        onClick={toggleExpanded}
        aria-expanded={isExpanded}
        aria-controls="international-content"
        className="flex w-full items-center justify-between gap-4 rounded-[22px] bg-surface p-5 text-left ring-1 ring-separator transition-shadow hover:shadow-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-6"
      >
        <span className="flex items-center gap-4">
          <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-50 text-sky-700">
            <Globe2 className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-[17px] font-semibold text-label-primary">Outside the U.S.? International crisis support</span>
            <span className="mt-0.5 block text-[14.5px] text-label-secondary">
              Find crisis hotlines and resources in other countries
            </span>
          </span>
        </span>
        <ChevronDown aria-hidden className={`h-5 w-5 shrink-0 text-label-tertiary transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
      </button>

      <div id="international-content" hidden={!isExpanded} className="hp-panel-in mt-4">
        <ul className="grid gap-3 md:grid-cols-2">
          {hotlines.map((hotline) => (
            <li key={hotline.id}>
              <CrisisCard hotline={hotline} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
