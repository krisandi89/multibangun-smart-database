export function LoadingSkeleton() {
  return (
    <div className="w-full bg-white dark:bg-slate-800/90 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700/80 overflow-hidden animate-pulse">
      <div className="p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900/80 flex gap-4">
        <div className="h-3 w-8 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-3 w-48 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-3 w-28 bg-slate-200 dark:bg-slate-700 rounded hidden md:block ml-auto" />
        <div className="h-3 w-44 bg-slate-200 dark:bg-slate-700 rounded" />
      </div>
      <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="p-4 flex flex-col md:flex-row md:items-center gap-4">
            <div className="h-4 w-8 bg-slate-200 dark:bg-slate-700 rounded hidden md:block" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-56 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-3 w-80 max-w-full bg-slate-100 dark:bg-slate-700/70 rounded" />
            </div>
            <div className="h-6 w-24 bg-slate-200 dark:bg-slate-700 rounded-full hidden md:block" />
            <div className="flex gap-2">
              <div className="h-7 w-28 bg-slate-200 dark:bg-slate-700 rounded-lg" />
              <div className="h-7 w-24 bg-slate-100 dark:bg-slate-700/70 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
