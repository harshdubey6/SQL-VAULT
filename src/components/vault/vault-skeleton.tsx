/** Server-rendered placeholder in the same layout while the vault streams in. */
export function VaultSkeleton() {
  const bar = "animate-pulse rounded-md bg-[#e9e5dc]";
  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="flex h-12 items-center gap-3">
        <div className="size-9 rounded-[10px] bg-ink" />
        <div className={`${bar} h-5 w-28`} />
        <div className="mx-auto h-10 w-28 rounded-xl bg-coral-200" />
        <div className={`${bar} h-10 w-[300px] rounded-xl`} />
      </div>
      <div className="flex min-h-0 flex-1 gap-3">
        <div className="bg-grid flex flex-1 gap-4 rounded-2xl border border-line p-4 pt-16">
          <div className="zone w-[310px] p-3 pt-9">
            <div className="card-hard h-full space-y-2 p-3">
              {Array.from({ length: 9 }, (_, i) => (
                <div key={i} className={`${bar} h-6`} style={{ width: `${60 + ((i * 13) % 35)}%`, marginLeft: (i % 3) * 14 }} />
              ))}
            </div>
          </div>
          <div className="zone flex-1 p-3 pt-9">
            <div className="card-hard h-full overflow-hidden">
              <div className="h-10 border-b-[1.5px] border-ink" />
              <div className="h-full bg-code" />
            </div>
          </div>
        </div>
        <div className="hidden w-[340px] flex-col gap-3 xl:flex">
          <div className="card-soft h-56" />
          <div className="card-soft flex-1" />
        </div>
      </div>
    </div>
  );
}
