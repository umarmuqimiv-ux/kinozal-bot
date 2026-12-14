export function HomeSkeleton() {
  return (
    <div className="space-y-6 pb-24">
      <div className="skeleton mx-4 mt-3 h-[340px] rounded-2xl" />
      {[1, 2].map((row) => (
        <div key={row} className="space-y-3 px-4">
          <div className="skeleton h-5 w-40 rounded-md" />
          <div className="flex gap-3 overflow-hidden">
            {[1, 2, 3].map((card) => (
              <div key={card} className="w-36 shrink-0 space-y-2">
                <div className="skeleton aspect-[2/3] w-full rounded-xl" />
                <div className="skeleton h-3.5 w-28 rounded" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function GridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 px-4 sm:grid-cols-3">
      {[1, 2, 3, 4, 5, 6].map((idx) => (
        <div key={idx} className="space-y-2">
          <div className="skeleton aspect-[2/3] w-full rounded-xl" />
          <div className="skeleton h-3.5 w-3/4 rounded" />
          <div className="skeleton h-3 w-1/2 rounded" />
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-4 p-4 pb-24">
      <div className="skeleton aspect-[2/3] max-h-[380px] w-full rounded-2xl" />
      <div className="skeleton h-7 w-2/3 rounded-lg" />
      <div className="flex gap-2">
        <div className="skeleton h-6 w-16 rounded-full" />
        <div className="skeleton h-6 w-20 rounded-full" />
        <div className="skeleton h-6 w-16 rounded-full" />
      </div>
      <div className="skeleton h-24 w-full rounded-xl" />
    </div>
  );
}
