"use client";

/**
 * A floating "scroll to top" button once a page is scrolled. It steps aside
 * where it would cover something: while the footer is in view (its links sit
 * under the button on a phone) and on Practice Architect, whose phone sheet
 * keeps its own actions at the bottom of the screen.
 */

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export function ScrollToTop() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [footerInView, setFooterInView] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 300);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const footer = document.querySelector("footer");
    if (!footer || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setFooterInView(entry.isIntersecting));
    io.observe(footer);
    return () => io.disconnect();
  }, [pathname]);

  if (pathname?.startsWith("/architect") || !scrolled || footerInView) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
      className="fixed bottom-6 right-6 z-50 h-12 w-12 rounded-full bg-evergreen-800 text-white shadow-elevated transition-colors duration-200 hover:bg-evergreen-900 focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2 active:scale-95 sm:bottom-8 sm:right-8"
      aria-label="Scroll to top"
    >
      <svg className="mx-auto h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
      </svg>
    </button>
  );
}
