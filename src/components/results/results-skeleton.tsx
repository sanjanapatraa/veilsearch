/** Loading skeleton with a GPU-friendly shimmer (transform only). */
export function ResultsSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading results" className="space-y-6">
      <div className="h-4 w-64 rounded bg-fg/[0.05]" />
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="relative overflow-hidden rounded-2xl p-1" style={{ opacity: 1 - i * 0.12 }}>
          <div className="mb-3 flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-fg/[0.06]" />
            <div className="h-3 w-40 rounded bg-fg/[0.06]" />
          </div>
          <div className="mb-2 h-5 w-3/4 rounded bg-fg/[0.07]" />
          <div className="mb-1.5 h-3.5 w-full rounded bg-fg/[0.05]" />
          <div className="h-3.5 w-2/3 rounded bg-fg/[0.05]" />
          <div className="animate-shimmer absolute inset-0 bg-gradient-to-r from-transparent via-fg/[0.04] to-transparent" />
        </div>
      ))}
    </div>
  );
}
