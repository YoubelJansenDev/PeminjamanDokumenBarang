export function SkeletonBlock({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-[#E2E7EA] ${className}`}
      aria-hidden="true"
    />
  );
}

export function KpiGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl border border-[#DDE3E7] bg-white p-6"
        >
          <div className="flex items-start justify-between">
            <SkeletonBlock className="h-4 w-32" />
            <SkeletonBlock className="h-9 w-9 rounded-lg" />
          </div>
          <SkeletonBlock className="mt-5 h-8 w-20" />
          <SkeletonBlock className="mt-2 h-3.5 w-36" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rounded-xl border border-[#DDE3E7] bg-white overflow-hidden">
      <div className="p-5 border-b border-[#DDE3E7] flex items-center justify-between gap-4">
        <SkeletonBlock className="h-5 w-40" />
        <SkeletonBlock className="h-6 w-20 rounded-full" />
      </div>
      <div className="divide-y divide-[#DDE3E7]">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="px-5 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1">
              <SkeletonBlock className="h-5 w-5 rounded" />
              <div className="space-y-2 flex-1 max-w-xs">
                <SkeletonBlock className="h-4 w-3/4" />
                <SkeletonBlock className="h-3 w-1/3" />
              </div>
            </div>
            <SkeletonBlock className="h-4 w-24 hidden sm:block" />
            <SkeletonBlock className="h-6 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function MasterDetailSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-7">
        <TableSkeleton rows={4} />
      </div>
      <div className="lg:col-span-5">
        <div className="rounded-xl border border-[#DDE3E7] bg-white p-6 space-y-5">
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-6 w-24 rounded-full" />
            <SkeletonBlock className="h-6 w-20 rounded-full" />
          </div>
          <div className="space-y-2">
            <SkeletonBlock className="h-6 w-3/4" />
            <SkeletonBlock className="h-4 w-1/2" />
          </div>
          <div className="border-t border-[#DDE3E7] pt-4 grid grid-cols-2 gap-4">
            <SkeletonBlock className="h-10 w-full" />
            <SkeletonBlock className="h-10 w-full" />
            <SkeletonBlock className="h-10 w-full" />
            <SkeletonBlock className="h-10 w-full" />
          </div>
          <SkeletonBlock className="h-16 w-full rounded-xl" />
          <div className="grid grid-cols-2 gap-3 pt-2">
            <SkeletonBlock className="h-10 w-full rounded-lg" />
            <SkeletonBlock className="h-10 w-full rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function BorrowFormSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-8 rounded-xl border border-[#DDE3E7] bg-white p-6 space-y-5">
        <SkeletonBlock className="h-6 w-44" />
        <SkeletonBlock className="h-11 w-full" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SkeletonBlock className="h-11 w-full" />
          <SkeletonBlock className="h-11 w-full" />
        </div>
        <SkeletonBlock className="h-11 w-full" />
        <SkeletonBlock className="h-24 w-full" />
      </div>
      <div className="lg:col-span-4 space-y-4">
        <div className="rounded-xl border border-[#DDE3E7] bg-white p-6 space-y-3">
          <SkeletonBlock className="h-9 w-9 rounded-lg" />
          <SkeletonBlock className="h-5 w-40" />
          <SkeletonBlock className="h-8 w-24" />
        </div>
        <div className="rounded-xl border border-[#DDE3E7] bg-white p-6 space-y-3">
          <SkeletonBlock className="h-4 w-36" />
          <SkeletonBlock className="h-3.5 w-full" />
          <SkeletonBlock className="h-3.5 w-5/6" />
        </div>
      </div>
    </div>
  );
}
