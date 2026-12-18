"use client";

/**
 * The clinical reference of a treatment: the record in full, for the reader
 * who wants it, one deliberate step away.
 *
 * A compact index of chapters grouped by what a professional looks for
 * (pharmacology and dosing, safety, evidence, questions and sources); a
 * chapter opens in a reading drawer beside the page on a wide screen and
 * from the bottom on a phone, with the previous and next chapter one tap
 * away. The drawer is a modal dialog: focus moves into it and stays there,
 * Escape, the close button, the backdrop and the browser's back button all
 * close it, and focus returns to the chapter that opened it. Closed, it is
 * not rendered at all for assistive technology or the screen.
 *
 * Every chapter's text is in the page (closed ones are `hidden`), so search
 * engines and find-in-page see the whole record, and `#guide-<id>` links
 * open a chapter directly (other pages link to `#guide-sources`).
 */

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";

export interface ReferenceChapter {
  id: string;
  title: string;
  group: string;
  minutes: number;
  content: React.ReactNode;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

export function ClinicalReference({ chapters, groupOrder, subject }: { chapters: ReferenceChapter[]; groupOrder: string[]; subject: string }) {
  const base = useId();
  const [openId, setOpenId] = useState<string | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const pushed = useRef(false);

  const groups = [...groupOrder.filter((g) => chapters.some((c) => c.group === g)), ...[...new Set(chapters.map((c) => c.group))].filter((g) => !groupOrder.includes(g))];
  const ordered = groups.flatMap((g) => chapters.filter((c) => c.group === g));
  const index = ordered.findIndex((c) => c.id === openId);
  const current = index >= 0 ? ordered[index] : null;
  const total = chapters.reduce((sum, c) => sum + c.minutes, 0);
  const known = ["contents", ...ordered.map((c) => c.id)].join("|");
  const showingContents = openId === "contents";

  const open = (id: string, from: HTMLElement | null) => {
    opener.current = from;
    setOpenId(id);
    try {
      if (!pushed.current) {
        history.pushState({ hpReference: id }, "", `#guide-${id}`);
        pushed.current = true;
      } else history.replaceState({ hpReference: id }, "", `#guide-${id}`);
    } catch {
      // History can be unavailable in embedded contexts.
    }
  };

  const close = useCallback(() => {
    if (pushed.current) {
      // The back button and the close button do the same thing: leave the chapter's address.
      pushed.current = false;
      try {
        history.back();
        return;
      } catch {
        // Fall through to closing in place.
      }
    }
    setOpenId(null);
    try {
      history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    } catch {
      // History can be unavailable in embedded contexts.
    }
  }, []);

  // Deep links and the back button: the address decides which chapter is open.
  useEffect(() => {
    const ids = new Set(known.split("|"));
    const fromHash = () => {
      const id = window.location.hash.replace(/^#guide-/, "");
      if (id && ids.has(id)) setOpenId(id);
      else {
        setOpenId(null);
        pushed.current = false;
      }
    };
    fromHash();
    window.addEventListener("popstate", fromHash);
    window.addEventListener("hashchange", fromHash);
    return () => {
      window.removeEventListener("popstate", fromHash);
      window.removeEventListener("hashchange", fromHash);
    };
  }, [known]);

  // Open: focus moves in, the page behind stops scrolling, Escape closes, Tab stays inside.
  useEffect(() => {
    if (!openId) {
      if (opener.current) {
        opener.current.focus({ preventScroll: true });
        opener.current = null;
      }
      return;
    }
    const sheet = sheetRef.current;
    sheet?.scrollTo({ top: 0 });
    sheet?.focus({ preventScroll: true });
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab" || !sheet) return;
      const items = [...sheet.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.closest("[hidden]"));
      if (items.length === 0) return;
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === firstEl || document.activeElement === sheet)) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      root.style.overflow = before;
    };
  }, [openId, close]);

  // A short record reads better as plain text than as an index of one chapter.
  if (ordered.length <= 2) {
    return (
      <div className="space-y-10">
        {ordered.map((chapter) => (
          <article key={chapter.id} id={`guide-panel-${chapter.id}`} aria-labelledby={ordered.length > 1 ? `${base}-${chapter.id}` : undefined}>
            {ordered.length > 1 && (
              <h3 id={`${base}-${chapter.id}`} className="font-display text-[26px] leading-tight text-label-primary">
                {chapter.title}
              </h3>
            )}
            <div className={ordered.length > 1 ? "mt-4" : ""}>{chapter.content}</div>
          </article>
        ))}
      </div>
    );
  }

  const chapterIndex = (inDrawer: boolean) => (
    <div className={`grid gap-x-10 gap-y-7 ${inDrawer ? "" : "sm:grid-cols-2 xl:grid-cols-4"}`}>
      {groups.map((group) => (
        <div key={group}>
          <h3 data-heading="sans" className="text-[13.5px] font-semibold text-label-tertiary">
            {group}
          </h3>
          <ul className="mt-2 grid gap-0.5">
            {ordered
              .filter((c) => c.group === group)
              .map((chapter) => (
                <li key={chapter.id}>
                  <button
                    type="button"
                    onClick={(e) => open(chapter.id, inDrawer ? opener.current : e.currentTarget)}
                    aria-haspopup={inDrawer ? undefined : "dialog"}
                    aria-controls={inDrawer ? undefined : `${base}-sheet`}
                    className="group -mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-[12px] px-2 text-left text-[15.5px] font-medium text-label-primary transition-colors hover:bg-white hover:text-evergreen-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {chapter.title}
                    <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-label-quaternary transition-transform group-hover:translate-x-0.5 group-hover:text-evergreen-700 motion-reduce:transition-none" />
                  </button>
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  );

  return (
    <div>
      {/* A phone gets one deliberate way in; the chapters list opens in the drawer. */}
      <button
        type="button"
        onClick={(e) => open("contents", e.currentTarget)}
        aria-haspopup="dialog"
        aria-controls={`${base}-sheet`}
        className="group flex w-full items-center justify-between gap-4 rounded-[20px] bg-white px-5 py-4 text-left ring-1 ring-separator transition-colors hover:ring-evergreen-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:hidden"
      >
        <span>
          <span className="block text-[16.5px] font-semibold text-label-primary">Open the clinical reference</span>
          <span className="mt-0.5 block text-[14px] text-label-secondary">
            {ordered.length} chapters · about {total} minutes in full
          </span>
        </span>
        <ArrowRight aria-hidden className="h-5 w-5 shrink-0 text-evergreen-700 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </button>
      <div className="hidden sm:block">
        <p className="text-[14px] text-label-tertiary">
          {ordered.length} chapters · about {total} minutes to read in full
        </p>
        <div className="mt-6">{chapterIndex(false)}</div>
      </div>

      {/* Reading drawer ------------------------------------------------------ */}
      <div
        aria-hidden="true"
        onClick={close}
        className={`fixed inset-0 z-40 bg-[rgba(37,41,37,0.22)] transition-opacity duration-300 motion-reduce:transition-none ${current || showingContents ? "opacity-100" : "pointer-events-none invisible opacity-0"}`}
      />
      <div
        id={`${base}-sheet`}
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={current ? `${base}-title-${current.id}` : showingContents ? `${base}-contents-title` : undefined}
        aria-label={current || showingContents ? undefined : `Clinical reference for ${subject}`}
        aria-hidden={!current && !showingContents}
        inert={!current && !showingContents}
        tabIndex={-1}
        className={`fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-[28px] bg-canvas focus:outline-none sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[min(680px,94vw)] sm:rounded-none sm:rounded-l-[28px] ${
          current || showingContents
            ? "visible translate-x-0 translate-y-0 shadow-[0_24px_64px_rgba(37,41,37,0.2)] transition-transform duration-[420ms] [transition-timing-function:cubic-bezier(0.22,0.61,0.36,1)] motion-reduce:transition-none"
            : "invisible translate-y-full shadow-none transition-[transform,visibility] duration-[420ms] motion-reduce:transition-none sm:translate-x-full sm:translate-y-0"
        }`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-separator bg-canvas/95 px-6 py-3 backdrop-blur sm:px-10">
          {current ? (
            <button
              type="button"
              onClick={() => open("contents", opener.current)}
              className="inline-flex min-h-11 min-w-0 items-center gap-1.5 truncate rounded-full px-1 text-[14px] font-medium text-evergreen-800 hover:text-evergreen-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <ArrowLeft aria-hidden className="h-4 w-4 shrink-0" /> <span className="truncate">All chapters · {current.group}</span>
            </button>
          ) : (
            <p className="truncate text-[13.5px] text-label-tertiary">Clinical reference</p>
          )}
          <button
            type="button"
            onClick={close}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[14.5px] font-medium text-label-secondary hover:bg-fill-quaternary hover:text-label-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X aria-hidden className="h-4 w-4" /> Close
          </button>
        </div>
        <div className="px-6 pb-12 pt-7 sm:px-10">
          <div hidden={!showingContents}>
            <h3 id={`${base}-contents-title`} className="font-display text-[30px] font-semibold leading-tight text-label-primary">
              Clinical reference
            </h3>
            <p className="mt-1.5 text-[14px] text-label-tertiary">
              {subject} · {ordered.length} chapters · about {total} minutes in full
            </p>
            <div className="mt-7">{chapterIndex(true)}</div>
          </div>
          {ordered.map((chapter) => (
            <article key={chapter.id} id={`guide-panel-${chapter.id}`} hidden={chapter.id !== openId} aria-labelledby={`${base}-title-${chapter.id}`}>
              <h3 id={`${base}-title-${chapter.id}`} className="font-display text-[30px] font-semibold leading-tight text-label-primary sm:text-[34px]">
                {chapter.title}
              </h3>
              <p className="mt-1.5 text-[14px] text-label-tertiary">{subject}, as the record holds it</p>
              <div className="mt-7">{chapter.content}</div>
            </article>
          ))}
          {current && (
            <nav aria-label="Chapters" className="mt-12 grid grid-cols-2 gap-3 border-t border-separator pt-6">
              {index > 0 ? (
                <button type="button" onClick={(e) => open(ordered[index - 1].id, opener.current ?? e.currentTarget)} className="min-h-11 rounded-[16px] p-3 text-left hover:bg-fill-quaternary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                  <span className="block text-[12.5px] text-label-tertiary">Previous</span>
                  <span className="inline-flex items-center gap-1.5 text-[15px] text-label-primary">
                    <ArrowLeft aria-hidden className="h-4 w-4" /> {ordered[index - 1].title}
                  </span>
                </button>
              ) : (
                <span />
              )}
              {index < ordered.length - 1 ? (
                <button type="button" onClick={(e) => open(ordered[index + 1].id, opener.current ?? e.currentTarget)} className="min-h-11 rounded-[16px] p-3 text-right hover:bg-fill-quaternary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                  <span className="block text-[12.5px] text-label-tertiary">Next</span>
                  <span className="inline-flex items-center gap-1.5 text-[15px] font-medium text-evergreen-700">
                    {ordered[index + 1].title} <ArrowRight aria-hidden className="h-4 w-4" />
                  </span>
                </button>
              ) : (
                <span className="self-center text-right text-[14px] text-label-tertiary">End of the reference</span>
              )}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
