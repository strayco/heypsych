"use client";

/**
 * Practice is one product with two activities (docs/active/PRODUCT.md §2):
 * discovering technology and designing a practice. This bar sits under the
 * header on every Practice page so a clinician always knows which one they
 * are in and can move to the other without losing their work (Practice
 * Architect keeps the practice in this browser).
 */

import Link from "next/link";
import { usePathname } from "next/navigation";

const MODES = [
  { label: "Discover technology", href: "/practice", owns: ["/practice", "/tools/for-clinicians", "/tools/compare", "/tools/alternatives", "/for-clinicians"] },
  { label: "Design your practice", href: "/architect", owns: ["/architect", "/blueprint"] },
];

export function PracticeNav() {
  const pathname = usePathname() ?? "";
  const active = MODES.find((m) => m.owns.some((p) => pathname === p || pathname.startsWith(`${p}/`)))?.href;
  return (
    <div className="border-b border-separator">
      <div className="mx-auto flex max-w-[1320px] items-center gap-5 overflow-x-auto px-5 sm:px-8">
        <span className="hidden shrink-0 text-[13px] font-semibold text-label-tertiary sm:block">Practice</span>
        <nav aria-label="Practice" className="flex shrink-0 items-center gap-1">
          {MODES.map((m) => {
            const on = active === m.href;
            return (
              <Link
                key={m.href}
                href={m.href}
                aria-current={on ? "page" : undefined}
                className={`relative inline-flex min-h-[46px] items-center px-2.5 text-[14.5px] font-medium transition-colors ${on ? "text-evergreen-800" : "text-label-secondary hover:text-label-primary"} after:absolute after:inset-x-2.5 after:bottom-0 after:h-[2px] after:rounded-full after:bg-evergreen-700 ${on ? "after:opacity-100" : "after:opacity-0"}`}
              >
                {m.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
