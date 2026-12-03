export default function AppLoading() {
  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1400px] mx-auto space-y-6 animate-fade-in" aria-busy="true" aria-label="Memuat halaman">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-44 rounded-xl bg-cream-200/80 animate-pulse" />
          <div className="h-4 w-72 max-w-full rounded-lg bg-cream-200/60 animate-pulse" />
        </div>
        <div className="h-11 w-36 rounded-xl bg-cream-200/80 animate-pulse" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="card p-5 space-y-3">
            <div className="flex items-start justify-between">
              <div className="h-4 w-28 rounded-lg bg-cream-200/80 animate-pulse" />
              <div className="size-11 rounded-2xl bg-cream-200/70 animate-pulse" />
            </div>
            <div className="h-7 w-32 rounded-xl bg-cream-200/90 animate-pulse" />
            <div className="h-4 w-24 rounded-lg bg-cream-200/60 animate-pulse" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="card p-5 xl:col-span-2 h-72 bg-white">
          <div className="h-5 w-40 rounded-lg bg-cream-200/80 animate-pulse mb-4" />
          <div className="h-52 w-full rounded-xl bg-cream-100 animate-pulse" />
        </div>
        <div className="card p-5 h-72 space-y-3">
          <div className="h-5 w-36 rounded-lg bg-cream-200/80 animate-pulse mb-2" />
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="h-10 w-full rounded-xl bg-cream-100 animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  );
}
