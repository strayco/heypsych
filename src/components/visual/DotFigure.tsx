/**
 * DotFigure: a natural frequency drawn as people, "about 5 in 100". The
 * count comes from the record's stated rate; the figure only draws it.
 */

export function DotFigure({ filled, total, label, caption }: { filled: number; total: number; /** The whole statement, read aloud: "About 5 in 100 children". */ label: string; caption?: string }) {
  const n = Math.max(1, Math.min(total, 100));
  const on = Math.max(0, Math.min(filled, n));
  const cols = n === 100 ? 20 : n === 20 ? 10 : Math.min(n, 10);
  return (
    <figure className="flex items-center gap-4">
      <div role="img" aria-label={label} className="grid shrink-0 gap-[3px]" style={{ gridTemplateColumns: `repeat(${cols}, 7px)` }}>
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className={`h-[7px] w-[7px] rounded-full ${i < on ? "bg-terracotta-500" : "bg-fill-tertiary"}`} />
        ))}
      </div>
      {caption && <figcaption className="text-[14px] leading-snug text-label-secondary">{caption}</figcaption>}
    </figure>
  );
}
