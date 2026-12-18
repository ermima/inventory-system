// src/app/(dashboard)/loading.tsx
// Shown instantly while the next page loads, so a click never feels frozen.
export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse" role="status" aria-label="Loading">
      <div className="space-y-2">
        <div className="h-7 w-56 rounded-lg bg-gray-200" />
        <div className="h-4 w-80 max-w-full rounded bg-gray-100" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-xl border bg-white shadow-sm p-4 space-y-3">
            <div className="h-3 w-20 rounded bg-gray-100" />
            <div className="h-6 w-28 rounded bg-gray-200" />
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-white shadow-sm overflow-hidden">
        <div className="h-12 bg-gray-50 border-b" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-4 border-b last:border-0">
            <div className="h-4 w-1/4 rounded bg-gray-100" />
            <div className="h-4 w-1/5 rounded bg-gray-100" />
            <div className="h-4 w-1/6 rounded bg-gray-100 ml-auto" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  )
}
