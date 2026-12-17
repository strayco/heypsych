import type React from "react";
import Image from "next/image";
import { ILLUSTRATIONS, type IllustrationId } from "@/lib/illustrations/registry";

/**
 * An original HeyPsych illustration by id. Decorative by default (alt=""),
 * because most sit beside a heading that already says what they show; pass
 * `meaningful` when the picture itself carries information.
 */
export function Illustration({
  id,
  meaningful = false,
  className,
  priority = false,
  sizes = "(min-width: 1024px) 560px, 100vw",
  style,
}: {
  id: IllustrationId;
  meaningful?: boolean;
  className?: string;
  priority?: boolean;
  sizes?: string;
  /** Merged over the default, which keeps the subject in frame (the registry's focus) when the image is cropped with object-cover. */
  style?: React.CSSProperties;
}) {
  const a = ILLUSTRATIONS[id];
  // A caller's own object-position class wins; otherwise the registry's focus keeps the subject in frame.
  const focus = className?.includes("object-[") ? undefined : a.focus;
  return <Image src={a.src} width={a.width} height={a.height} alt={meaningful ? a.alt : ""} className={className} priority={priority} sizes={sizes} style={{ objectPosition: focus, ...style }} unoptimized />;
}
