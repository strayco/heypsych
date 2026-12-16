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
}: {
  id: IllustrationId;
  meaningful?: boolean;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  const a = ILLUSTRATIONS[id];
  return <Image src={a.src} width={a.width} height={a.height} alt={meaningful ? a.alt : ""} className={className} priority={priority} sizes={sizes} unoptimized />;
}
