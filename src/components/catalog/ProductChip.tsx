import Link from "next/link";

/**
 * Product identity without borrowed logos. HeyPsych has no licence to use
 * vendors' marks, so a product is its name, set consistently, beside a
 * monogram in one of the brand's quiet tints (chosen from the product's
 * slug, so it is stable wherever the product appears). The page stays one
 * coherent design however varied the catalog becomes.
 */

export function monogram(name: string): string {
  const words = name.replace(/\(.*?\)/g, "").split(/[\s/&.-]+/).filter(Boolean);
  if (words.length >= 2 && words[1][0] && /[A-Za-z0-9]/.test(words[1][0])) return (words[0][0] + words[1][0]).toUpperCase();
  return name.slice(0, 2).replace(/^./, (c) => c.toUpperCase());
}

/**
 * Products have no mark of their own here: generic initials in a tinted tile read as fake logos
 * (docs/active/PRODUCT.md §5), and real logos are not used without a licence. The product's name,
 * set in type beside where this sat, carries its identity. Kept as a component so a licensed logo
 * can return in one place.
 */
export function ProductMonogram(_props: { slug: string; name: string; size?: number }) {
  return null;
}

export function ProductChip({ slug, name, href, meta }: { slug: string; name: string; href: string; meta?: string }) {
  return (
    <Link href={href} className="group flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 ring-1 ring-separator transition-shadow hover:shadow-elevated">
      <ProductMonogram slug={slug} name={name} />
      <span className="min-w-0">
        <span className="block text-[14.5px] font-semibold text-label-primary group-hover:text-evergreen-800">{name}</span>
        {meta && <span className="block text-[12.5px] text-label-secondary">{meta}</span>}
      </span>
    </Link>
  );
}
