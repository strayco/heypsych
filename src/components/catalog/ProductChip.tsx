import Link from "next/link";

/**
 * Product identity without borrowed logos. HeyPsych has no licence to use
 * vendors' marks, so a product is its name, set consistently, beside a
 * monogram in one of the brand's quiet tints (chosen from the product's
 * slug, so it is stable wherever the product appears). The page stays one
 * coherent design however varied the catalog becomes.
 */

const TINTS = [
  "bg-botanical-100 text-botanical-800",
  "bg-mist-100 text-mist-700",
  "bg-sky-100 text-sky-700",
  "bg-terracotta-100 text-terracotta-700",
  "bg-teal-100 text-teal-700",
  "bg-ivory-deep text-ink",
];

function tintFor(slug: string): string {
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  return TINTS[h % TINTS.length];
}

export function monogram(name: string): string {
  const words = name.replace(/\(.*?\)/g, "").split(/[\s/&.-]+/).filter(Boolean);
  if (words.length >= 2 && words[1][0] && /[A-Za-z0-9]/.test(words[1][0])) return (words[0][0] + words[1][0]).toUpperCase();
  return name.slice(0, 2).replace(/^./, (c) => c.toUpperCase());
}

export function ProductMonogram({ slug, name, size = 36 }: { slug: string; name: string; size?: number }) {
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-[10px] font-semibold tracking-[-0.01em] ${tintFor(slug)}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}>
      {monogram(name)}
    </span>
  );
}

export function ProductChip({ slug, name, href, meta }: { slug: string; name: string; href: string; meta?: string }) {
  return (
    <Link href={href} className="group flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 ring-1 ring-separator transition-shadow hover:shadow-elevated">
      <ProductMonogram slug={slug} name={name} />
      <span className="min-w-0">
        <span className="block truncate text-[14.5px] font-semibold text-label-primary group-hover:text-evergreen-800">{name}</span>
        {meta && <span className="block truncate text-[12.5px] text-label-secondary">{meta}</span>}
      </span>
    </Link>
  );
}
