/**
 * DotFigure: a natural frequency drawn as a small population, "1 in 20",
 * with who it is about beside it ("children worldwide"). The count comes
 * from the record's stated rate; the figure only draws it, one dot per
 * person, the counted ones first, in the subject's own colour. The words
 * carry the meaning (the dots are decoration of the printed figure), so a
 * screen reader hears the statement once.
 */

/** Columns and dot size by how many people the figure draws. */
function grid(total: number): { cols: number; size: number; gap: number } {
  if (total <= 20) return { cols: Math.max(1, Math.ceil(total / 2)), size: 9, gap: 4 };
  if (total <= 50) return { cols: 10, size: 9, gap: 4 };
  if (total <= 100) return { cols: 10, size: 7, gap: 3 };
  return { cols: 20, size: 5, gap: 3 };
}

export function DotFigure({
  filled,
  total,
  rate,
  detail,
  label,
  accent,
}: {
  filled: number;
  total: number;
  /** The rate as drawn: "1 in 20". */
  rate: string;
  /** Who and where, under the rate: "children worldwide, in a given year". */
  detail: string;
  /** The whole statement, for the figure's accessible name: "About 1 in 20 children worldwide". */
  label: string;
  /** The subject's accent colour for the counted dots. */
  accent?: string;
}) {
  const n = Math.max(1, Math.min(total, 200));
  const on = Math.max(0, Math.min(filled, n));
  const g = grid(n);
  return (
    <figure aria-label={label} className="flex items-center gap-5">
      <div aria-hidden className="grid min-w-[126px] shrink-0 content-center" style={{ gridTemplateColumns: `repeat(${g.cols}, ${g.size}px)`, gap: `${g.gap}px` }}>
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className={`rounded-full ${i < on ? "" : "bg-fill-tertiary"}`} style={{ width: g.size, height: g.size, ...(i < on ? { background: accent ?? "var(--color-terracotta-500)" } : {}) }} />
        ))}
      </div>
      <figcaption className="min-w-0">
        <span className="hp-figures block font-display text-[30px] font-semibold leading-none text-label-primary sm:text-[34px]">{rate}</span>
        <span className="mt-1.5 block text-[15px] leading-snug text-label-secondary">{detail}</span>
      </figcaption>
    </figure>
  );
}
