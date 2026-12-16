/**
 * Loading state for a reference hub: the shape of the page that is coming
 * (title, search, a row of topic tiles), quietly pulsing, so nothing jumps
 * when it arrives. Pulsing stops for people who prefer reduced motion.
 */

export function DirectoryLoading({ tiles = 8 }: { tiles?: number }) {
  const bar = "animate-pulse rounded-full bg-fill-tertiary motion-reduce:animate-none";
  return (
    <div className="bg-canvas" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>
      <div className="mx-auto max-w-[1320px] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
        <div className={`h-3.5 w-28 ${bar}`} />
        <div className={`mt-6 h-12 w-2/3 max-w-[420px] sm:h-14 ${bar}`} />
        <div className={`mt-5 h-4 w-full max-w-[560px] ${bar}`} />
        <div className={`mt-2.5 h-4 w-4/5 max-w-[460px] ${bar}`} />
        <div className={`mt-8 h-14 w-full max-w-[52rem] ${bar}`} />
        <div className="mt-14 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          {Array.from({ length: tiles }).map((_, i) => (
            <div key={i} className="h-[124px] animate-pulse rounded-[24px] bg-fill-quaternary motion-reduce:animate-none sm:h-[188px]" />
          ))}
        </div>
      </div>
    </div>
  );
}
