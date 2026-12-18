"use client";

/**
 * A link to a closed section (#cd-differential) opens it, on arrival, when the
 * address changes and when the link is followed again, so an index entry
 * never lands on a shut door.
 */

import { useEffect } from "react";

function openFor(id: string, scroll: boolean) {
  const target = id ? document.getElementById(id) : null;
  if (!target) return;
  const details = target instanceof HTMLDetailsElement ? target : target.closest("details");
  if (details && !details.open) {
    details.open = true;
    if (scroll) requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
  }
}

export function OpenOnHash() {
  useEffect(() => {
    const fromHash = () => openFor(decodeURIComponent(window.location.hash.slice(1)), true);
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href^='#']");
      if (a) openFor(decodeURIComponent((a.getAttribute("href") ?? "").slice(1)), false);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      document.removeEventListener("click", onClick);
    };
  }, []);
  return null;
}
