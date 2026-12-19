"use client";

/**
 * A day in the reader's own time zone. The server renders the UTC day (it
 * cannot know the reader's zone); in the browser it becomes the reader's
 * day, so a Blueprint worked out at 10pm in California never says
 * tomorrow. No mismatch on hydration: the server's value is used until the
 * page is live (`useSyncExternalStore`).
 */

import { useSyncExternalStore } from "react";

const never = () => () => {};

function day(iso: string, timeZone?: string): string {
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", ...(timeZone ? { timeZone } : {}) });
}

export function LocalDate({ iso }: { iso: string }) {
  const text = useSyncExternalStore(
    never,
    () => day(iso),
    () => day(iso, "UTC")
  );
  return <time dateTime={iso}>{text}</time>;
}
