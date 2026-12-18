/**
 * The room at the centre of the practice model: the painting for this kind
 * of practice at an exact size (WebP, PNG fallback), so nothing moves when
 * it loads. A practice that sees clients only online has no room to show;
 * its centre says so in words rather than picturing an office it does not
 * have (`src/lib/illustrations/practice-environments.ts`).
 */

import { MonitorSmartphone } from "lucide-react";
import { ENVIRONMENT_MAX_SIZE, type PracticeEnvironment as Environment } from "@/lib/illustrations/practice-environments";

export function PracticeEnvironment({ environment, size }: { environment: Environment; size: number }) {
  const px = Math.min(ENVIRONMENT_MAX_SIZE, Math.round(size));
  const art = environment.art;
  if (!art) {
    return (
      <div style={{ width: px, height: px }} className="flex flex-col items-center justify-center gap-2 rounded-full bg-[radial-gradient(circle_at_50%_38%,var(--color-ivory)_0%,var(--color-ivory-deep)_100%)] text-evergreen-800">
        <MonitorSmartphone aria-hidden strokeWidth={1.25} style={{ width: px * 0.22, height: px * 0.22 }} />
        <p className="font-display leading-tight" style={{ fontSize: Math.max(15, Math.round(px * 0.075)) }}>
          {environment.caption}
        </p>
      </div>
    );
  }
  return (
    <picture>
      <source srcSet={art.webp} type="image/webp" />
      {/* A fixed-size painting with its own WebP source: nothing for the image optimizer to do. */}
      <img src={art.png} width={art.width} height={art.height} alt={art.alt} decoding="async" fetchPriority="high" draggable={false} style={{ width: px, height: px }} className="block select-none rounded-full" />
    </picture>
  );
}
