export default function ProvidersLoading() {
  return (
    <div className="min-h-screen bg-canvas" aria-busy="true">
      <div className="mx-auto max-w-[1320px] px-5 pb-24 pt-8 sm:px-8 sm:pt-12 lg:pt-14">
        <div className="space-y-4">
          <div className="h-12 w-2/3 max-w-lg animate-pulse rounded-[14px] bg-fill-tertiary" />
          <div className="h-5 w-full max-w-2xl animate-pulse rounded bg-fill-quaternary" />
          <div className="h-5 w-4/5 max-w-xl animate-pulse rounded bg-fill-quaternary" />
        </div>
        <div className="mt-8 h-28 w-full animate-pulse rounded-[28px] bg-fill-quaternary" />
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex gap-3.5 rounded-[22px] bg-surface p-5 ring-1 ring-separator">
              <div className="h-12 w-12 shrink-0 animate-pulse rounded-[14px] bg-fill-tertiary" />
              <div className="flex-1 space-y-2.5 pt-1">
                <div className="h-4 w-2/3 animate-pulse rounded bg-fill-tertiary" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-fill-quaternary" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-fill-quaternary" />
              </div>
            </div>
          ))}
        </div>
        <p className="sr-only">Loading the psychiatrist directory</p>
      </div>
    </div>
  );
}
