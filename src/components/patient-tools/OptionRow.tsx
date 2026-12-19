/**
 * One app or online service, as a row people can decide from: its kind of
 * help (always named, so an app is never mistaken for a therapist), what it
 * is in one complete line, then the price as the record states it, the
 * research and the privacy grade, each said plainly when the record has
 * nothing ("Research not in HeyPsych's records", never blank or zero).
 * Server-safe; the save heart is the only island.
 */

import Link from "next/link";
import { CARE_KIND_LABEL, type FinderApp } from "@/domains/patient-tools/finder/model";
import { GRADE_MEANING } from "@/domains/patient-tools/privacy";
import { CARE_KIND_ICON } from "@/components/care/kind-icons";
import { SaveButton } from "./shelves/SaveButton";

/** Each kind in its own ink, with its icon, so self-guided, peer, coaching, therapy and psychiatry never blur together. */
const KIND_INK: Record<FinderApp["kind"], string> = {
  "self-guided": "text-botanical-800",
  peer: "text-caution-800",
  coaching: "text-mist-700",
  therapy: "text-evergreen-700",
  psychiatry: "text-sky-700",
  "therapy-psychiatry": "text-sky-700",
};

const RESEARCH_SHORT: Record<string, string> = {
  "Strong research support": "Strong support",
  "Some research support": "Some support",
  "Limited research": "Limited",
  "Early research": "Early",
};

export function kindLabel(app: Pick<FinderApp, "kind" | "ai"> & Partial<Pick<FinderApp, "prescription">>): string {
  const rx = app.prescription === "only" ? " · prescription only" : app.prescription === "option" ? " · also by prescription" : "";
  return `${CARE_KIND_LABEL[app.kind]}${app.ai && app.kind === "self-guided" ? " · AI chat" : ""}${rx}`;
}

export function OptionRow({ app, headingLevel = 3 }: { app: FinderApp; headingLevel?: 3 | 4 | 5 }) {
  const H = (`h${headingLevel}` as "h3" | "h4" | "h5");
  const KindIcon = CARE_KIND_ICON[app.kind];
  return (
    <article className="group relative py-4">
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 pt-0.5">
            <H className="text-[17px] font-semibold leading-snug text-label-primary">
              <Link
                href={app.href}
                className="after:absolute after:inset-0 after:rounded-[16px] after:content-[''] group-hover:text-evergreen-800 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-accent"
              >
                {app.name}
              </Link>
            </H>
            <p className={`mt-0.5 flex items-center gap-1.5 text-[13.5px] font-medium ${KIND_INK[app.kind]}`}>
              <KindIcon aria-hidden className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
              {kindLabel(app)}
            </p>
          </div>
          <SaveButton slug={app.slug} name={app.name} className="-mr-2 -mt-1.5" />
        </div>
        <p className="mt-1.5 text-[15px] leading-relaxed text-label-secondary">{app.line}</p>
        <dl className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1.5 text-[14px] leading-snug">
          <div className="flex min-w-0 gap-1.5">
            <dt className="shrink-0 text-label-tertiary">Cost</dt>
            <dd className="min-w-0 text-label-primary">{app.cost}</dd>
          </div>
          <div className="flex gap-1.5">
            <dt className="text-label-tertiary">Research</dt>
            <dd className={app.evidence ? "text-label-primary" : "text-label-secondary"}>{app.evidence ? RESEARCH_SHORT[app.evidence] ?? app.evidence : "Not in HeyPsych’s records"}</dd>
          </div>
          <div className="flex min-w-0 gap-1.5">
            <dt className="shrink-0 text-label-tertiary">Privacy</dt>
            <dd className={app.privacy ? "text-label-primary" : "text-label-secondary"}>
              {app.privacy ? (
                <>
                  {app.privacy}
                  <span className="text-label-secondary"> · {GRADE_MEANING[app.privacy as keyof typeof GRADE_MEANING] ?? "graded from its privacy policy"}</span>
                </>
              ) : (
                "Not graded"
              )}
            </dd>
          </div>
        </dl>
        {app.limited && <p className="mt-2 text-[13.5px] leading-snug text-caution-800">{app.limited}</p>}
      </div>
    </article>
  );
}
