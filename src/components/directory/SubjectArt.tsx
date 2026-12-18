/**
 * A subject's own picture on its palette's ground, cropped to the shape a
 * layout needs while keeping the subject in frame (the registry's `focus`).
 * Decorative: it sets recognition beside a heading that already names the
 * subject, so it carries no text alternative and never states a fact.
 *
 * Server-safe.
 */

import { Illustration } from "@/components/illustrations/Illustration";
import { ILLUSTRATIONS, type IllustrationId } from "@/lib/illustrations/registry";

export function SubjectArt({
  id,
  ground,
  className = "",
  sizes,
  priority = false,
}: {
  id: IllustrationId;
  /** The palette ground behind the picture (shows while it loads and around a contained crop). */
  ground: string;
  /** Size and shape: the picture covers this box. */
  className?: string;
  sizes: string;
  priority?: boolean;
}) {
  return (
    // No position of its own: callers place it (in flow, or absolutely inside a tile).
    <div aria-hidden className={`overflow-hidden ${className}`} style={{ background: ground, ["--focus" as string]: ILLUSTRATIONS[id].focus }}>
      <Illustration id={id} priority={priority} className="h-full w-full object-cover [object-position:var(--focus)]" sizes={sizes} />
    </div>
  );
}
