"use client";

import Link from "next/link";

const POPULAR_RESOURCES = [
  { name: "PHQ-9", slug: "phq-9", label: "Depression Assessment" },
  { name: "GAD-7", slug: "gad-7", label: "Anxiety Assessment" },
  { name: "988 Lifeline", slug: "988-lifeline", label: "Crisis Support", href: "/resources/support-community" },
  { name: "Find a Therapist", slug: "finding-a-therapist", label: "How-to Guide" },
  { name: "BetterHelp", slug: "betterhelp", label: "Online Therapy" },
  { name: "Crisis Text Line", slug: "crisis-text-line", label: "Text Support", href: "/resources/support-community" },
];

/** A few direct links people use to get straight to a resource. */
export function PopularResourceChips() {
  return (
    <div>
      <p className="text-[14px] text-label-tertiary">Quick links</p>
      <ul className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
        {POPULAR_RESOURCES.map((resource) => (
          <li key={resource.slug} className="shrink-0">
            <Link
              href={resource.href || `/resources/${resource.slug}`}
              className="inline-flex min-h-10 items-center gap-2 rounded-full bg-surface px-4 text-[14px] font-medium text-label-primary ring-1 ring-separator transition-colors hover:ring-evergreen-300"
            >
              <span className="font-semibold">{resource.name}</span>
              <span className="text-[13px] font-normal text-label-tertiary">{resource.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
