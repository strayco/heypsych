"use client";

/**
 * Practice is one product with two activities (docs/active/PRODUCT.md §2):
 * discovering technology and designing a practice. This bar sits under the
 * header on Practice pages so a clinician always knows which one they are in
 * and can move to the other without losing their work (Practice Architect
 * keeps the practice in this browser).
 *
 * Two activities, always both in view: on a phone the bar splits into two
 * equal halves whose labels wrap rather than run off the edge, so no clipped
 * control is ever the only sign that the other activity exists.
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
      <div className="mx-auto flex max-w-[1320px] items-stretch gap-5 px-5 sm:px-8">
        <span className="hidden shrink-0 self-center text-[13px] font-semibold text-label-tertiary sm:block">Practice</span>
        <nav aria-label="Practice" className="grid min-w-0 flex-1 grid-cols-2 sm:flex sm:flex-none sm:items-center sm:gap-1">
          {MODES.map((m) => {
            const on = active === m.href;
            return (
              <Link
                key={m.href}
                href={m.href}
                aria-current={on ? "page" : undefined}
                className={`relative flex min-h-[46px] items-center justify-center px-2 py-2 text-center text-[14.5px] font-medium leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent sm:justify-start sm:px-2.5 sm:text-left ${on ? "text-evergreen-800" : "text-label-secondary hover:text-label-primary"} after:absolute after:inset-x-2 after:bottom-0 after:h-[2px] after:rounded-full after:bg-evergreen-700 sm:after:inset-x-2.5 ${on ? "after:opacity-100" : "after:opacity-0"}`}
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
