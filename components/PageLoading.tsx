// Loading states. Shapes mirror the real pages so content doesn't jump when it arrives.

function Bar({ className }: { className: string }) {
  return <div className={`animate-shimmer rounded-lg bg-secondary ${className}`} />;
}

/** Used by each route segment's loading.tsx: shows instantly on click while data streams in. */
export function PageLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading...</span>
      <div className="space-y-3">
        <Bar className="h-3 w-24" />
        <Bar className="h-9 w-2/3" />
      </div>
      <div className="rounded-2xl border border-border/80 bg-card p-6">
        <div className="space-y-3">
          <Bar className="h-4 w-1/3" />
          <Bar className="h-4 w-full" />
          <Bar className="h-4 w-5/6" />
        </div>
      </div>
      <div className="rounded-2xl border border-border/80 bg-card p-6">
        <div className="space-y-3">
          <Bar className="h-4 w-1/4" />
          <Bar className="h-12 w-full" />
          <Bar className="h-12 w-full" />
        </div>
      </div>
    </div>
  );
}

/** Whole-app fallback while we check who is signed in (header + page skeleton). */
export function ShellLoading({ width }: { width: "narrow" | "wide" }) {
  const max = width === "wide" ? "max-w-6xl" : "max-w-3xl";
  return (
    <div className="flex min-h-screen flex-col">
      <div className="border-b border-border/70 bg-background/80">
        <div className={`mx-auto flex items-center gap-3 px-4 py-3 sm:px-6 ${max}`}>
          <div className="size-9 rounded-[0.7rem] bg-primary" />
          <Bar className="h-4 w-28" />
        </div>
      </div>
      <div className={`mx-auto w-full flex-1 px-4 py-8 sm:px-6 sm:py-10 ${max}`}>
        <PageLoading />
      </div>
    </div>
  );
}
