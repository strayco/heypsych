import React from "react";
import { Check } from "lucide-react";

interface Props {
  categories: Array<{ id: string; label: string; count: number }>;
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
}

/** Who a line is for, as chips; on a phone they scroll sideways in one row. */
export function CrisisCategoryFilter({ categories, selectedCategory, onSelectCategory }: Props) {
  const chip = (on: boolean) =>
    `inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 ${
      on ? "bg-evergreen-800 text-white" : "bg-surface text-label-primary ring-1 ring-separator hover:ring-evergreen-300"
    }`;
  return (
    <div role="group" aria-label="Who the line is for" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden">
      <button type="button" onClick={() => onSelectCategory(null)} className={chip(selectedCategory === null)} aria-pressed={selectedCategory === null}>
        All
      </button>
      {categories.map((category) => {
        const on = selectedCategory === category.id;
        return (
          <button key={category.id} type="button" onClick={() => onSelectCategory(on ? null : category.id)} className={chip(on)} aria-pressed={on}>
            {on && <Check aria-hidden className="h-3.5 w-3.5" />}
            {category.label}
            <span className={`tabular-nums ${on ? "text-white/70" : "text-label-tertiary"}`}>{category.count}</span>
          </button>
        );
      })}
    </div>
  );
}
