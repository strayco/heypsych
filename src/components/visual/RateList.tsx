/**
 * RateList: how many people in 100 report each item (side effects in
 * clinical studies), on one shared scale so lengths compare honestly. A
 * range is drawn as a span; an item the record gives no clean figure for
 * keeps the record's own words and draws no bar, so unknown is never drawn
 * as zero and an upper bound is never drawn as a typical rate. Underneath it
 * is a list; the bars are decoration of the printed figures.
 */

export interface RateItem {
  id: string;
  label: string;
  low: number | null;
  high: number | null;
  /** The printed figure ("26 in 100") or the record's words ("Common; rates vary"). */
  text: string | null;
}

export function RateList({ items, label, caption }: { items: RateItem[]; label: string; caption?: string }) {
  if (items.length === 0) return null;
  const top = Math.max(...items.map((i) => i.high ?? 0));
  const scale = Math.max(10, Math.ceil(top / 10) * 10);
  return (
    <figure>
      <ul aria-label={label} className="divide-y divide-[var(--color-separator)] border-y border-separator">
        {items.map((item) => {
          const drawn = item.low !== null && item.high !== null;
          const short = (item.text ?? "").length <= 16;
          return (
            <li key={item.id} className="py-3.5">
              <div className={short ? "flex items-baseline justify-between gap-4" : ""}>
                <p className="text-[16px] font-medium leading-snug text-label-primary">{item.label}</p>
                {item.text && <p className={`hp-figures text-[14px] leading-snug text-label-secondary ${short ? "shrink-0" : "mt-0.5"}`}>{item.text}</p>}
              </div>
              {drawn && (
                <span aria-hidden className="relative mt-2.5 block h-1.5 overflow-hidden rounded-full bg-fill-tertiary">
                  <span
                    className="absolute inset-y-0 rounded-full bg-sky-600"
                    style={{
                      left: item.low === item.high ? 0 : `${(item.low! / scale) * 100}%`,
                      width: `${(((item.low === item.high ? item.high! : item.high! - item.low!) / scale) * 100).toFixed(2)}%`,
                      minWidth: "4px",
                    }}
                  />
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {caption && <figcaption className="mt-3 text-[13.5px] leading-relaxed text-label-tertiary">{caption}</figcaption>}
    </figure>
  );
}
