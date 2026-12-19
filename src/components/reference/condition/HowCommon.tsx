/**
 * How common a condition is, as the record states it: each clean rate drawn
 * as a natural frequency with its population, place and timeframe, and what
 * the record's sentence says beyond those rates (who it is more common in,
 * whether it comes back), so no figure is stated twice. A rate is a share of
 * a population, never a person's chance, and the line says where the figure
 * comes from: the page's sources when the record cites any, otherwise that
 * none is listed.
 */

import { DotFigure } from "@/components/visual/DotFigure";
import type { FrequencyFigure } from "@/domains/visual/condition-reference";

export function HowCommon({ figures, sentence, sources, accent }: { figures: FrequencyFigure[]; sentence: string | null; sources: number; accent?: string }) {
  if (figures.length === 0) return null;
  return (
    <section id="how-common" aria-labelledby="how-common-title" className="mt-9 scroll-mt-32">
      <h3 id="how-common-title" data-heading="sans" className="text-[15px] font-semibold text-label-primary">
        How common it is
      </h3>
      <div className="mt-4 grid gap-4">
        {figures.map((f) => (
          <DotFigure key={f.caption} filled={f.filled} total={f.total} rate={f.rate} detail={[`${f.group}${f.place ? ` ${f.place}` : ""}`, f.timeframe].filter(Boolean).join(", ")} label={f.caption} accent={accent} />
        ))}
      </div>
      {sentence && <p className="mt-5 max-w-[40rem] text-[15.5px] leading-relaxed text-label-secondary">{sentence}</p>}
      <p className="mt-3 max-w-[40rem] text-[14px] leading-relaxed text-label-tertiary">
        A share of a population, not anyone’s personal chance.{" "}
        {sources > 0 ? (
          <a href="#cd-references" className="underline decoration-separator-opaque underline-offset-4 hover:text-label-secondary">
            This page’s sources
          </a>
        ) : (
          <>No source is listed for it in HeyPsych’s record yet.</>
        )}
      </p>
    </section>
  );
}
