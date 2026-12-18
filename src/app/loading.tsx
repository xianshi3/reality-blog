export default function Loading() {
  return (
    <div className="min-h-screen">
      {/* Header skeleton */}
      <div className="h-16 navbar-glass" />

      <div className="max-w-[104rem] mx-auto px-4 sm:px-6 py-8">
        <div className="flex gap-8">
          {/* Left sidebar skeleton */}
          <div className="hidden xl:block w-60 space-y-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-44 skeleton-block" />
            ))}
          </div>

          {/* Main content skeleton */}
          <div className="flex-1 space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="skeleton-block" style={{ height: 360 }} />
            ))}
          </div>

          {/* Right sidebar skeleton */}
          <div className="hidden xl:block w-60 space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-36 skeleton-block" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
