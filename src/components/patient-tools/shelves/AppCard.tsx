/**
 * Compact app card. Works on the server and inside islands.
 *
 * Every card, in every category, reads the same way: what it is (its main
 * approach — "Learn a program", "Specialist care"), the one-line summary, the
 * price, then the shared fact row. When the card is a pick, the role it won
 * ("Best-studied") and the fact that earned it sit at the top.
 */

import Link from "next/link";
import { ProductMonogram } from "@/components/catalog/ProductChip";
import type { FinderApp } from "@/domains/patient-tools/finder/model";
import { APPROACHES, type ApproachId } from "@/domains/patient-tools/fit/model";
import { whatYouGet } from "@/domains/patient-tools/shelves/model";
import { FactRow } from "@/components/patient-tools/fit/FactRow";
import { SaveButton } from "./SaveButton";

export function AppCard({
  app,
  wide = false,
  role,
  because,
  approachId,
}: {
  app: FinderApp;
  wide?: boolean;
  /** Role, e.g. "Best-studied". */
  role?: string;
  /** The fact behind the role. */
  because?: string;
  /** Approach to show, when the card sits on a particular step. */
  approachId?: ApproachId | null;
}) {
  const approach = APPROACHES.find((a) => a.id === (approachId !== undefined ? approachId : app.approaches[0]));
  const human = app.help.some((h) => h !== "self-guided");
  return (
    <article
      className={`group relative flex h-full w-full flex-col rounded-[22px] bg-white p-4 ring-1 ring-separator transition-[box-shadow,transform] duration-200 focus-within:shadow-elevated hover:-translate-y-0.5 hover:shadow-elevated motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
        wide ? "" : "w-[17rem] shrink-0 snap-start sm:w-[18.5rem]"
      }`}
    >
      {role && (
        <p className="mb-3 border-b border-separator pb-2.5">
          <span className="block text-[13px] font-semibold text-evergreen-800">{role}</span>
          {because && <span className="mt-0.5 block text-[12.5px] leading-snug text-label-tertiary">{because}</span>}
        </p>
      )}
      <div className="flex items-start gap-3">
        <ProductMonogram slug={app.slug} name={app.name} size={42} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[16px] font-semibold leading-tight text-label-primary">
            <Link
              href={app.href}
              className="after:absolute after:inset-0 after:rounded-[22px] after:content-[''] group-hover:text-evergreen-800 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-accent"
            >
              {app.name}
            </Link>
          </h3>
          <p className={`mt-0.5 truncate text-[13px] font-medium ${human ? "text-sky-700" : "text-evergreen-700"}`}>{approach ? approach.label : whatYouGet(app)}</p>
        </div>
        <SaveButton slug={app.slug} name={app.name} className="-mr-1 -mt-1" />
      </div>
      {app.summary && <p className="mt-3 line-clamp-2 text-[14px] leading-snug text-label-secondary">{app.summary}</p>}
      {app.limited && <p className="mt-2 line-clamp-1 text-[12.5px] text-label-tertiary">{app.limited}</p>}
      <div className="mt-auto pt-3">
        <p className="line-clamp-1 text-[13.5px] font-medium text-label-primary">
          {app.cost}
          {app.pay.includes("insurance") && app.costTier !== "insurance" && <span className="font-normal text-botanical-700"> · Takes insurance</span>}
        </p>
        <FactRow app={app} className="mt-2.5" />
      </div>
    </article>
  );
}
