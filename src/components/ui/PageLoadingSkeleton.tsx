import { Skeleton } from "@/components/ui/Skeleton";

export function StorePageLoadingSkeleton() {
  return (
    <main className="min-h-[70vh] bg-brand-cream" aria-busy="true" aria-label="Loading page">
      <div className="container-store py-10 sm:py-14">
        <div className="mb-10 grid gap-8 lg:grid-cols-[1.35fr_0.65fr]">
          <Skeleton className="min-h-[330px] w-full sm:min-h-[430px]" />
          <div className="flex flex-col justify-center space-y-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-12 w-4/5 sm:h-16" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <div className="flex gap-3 pt-3"><Skeleton className="h-11 w-32" /><Skeleton className="h-11 w-28" /></div>
          </div>
        </div>
        <div className="mb-5 flex items-center justify-between"><Skeleton className="h-7 w-44" /><Skeleton className="h-4 w-20" /></div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => <div key={index} className="space-y-3"><Skeleton className="aspect-[3/4] w-full" /><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-1/2" /></div>)}
        </div>
      </div>
    </main>
  );
}

export function AdminPageLoadingSkeleton() {
  return (
    <main className="min-h-screen flex-1 bg-gray-50 p-5 sm:p-8" aria-busy="true" aria-label="Loading administrator page">
      <div className="max-w-6xl space-y-7">
        <div className="space-y-2"><Skeleton className="h-8 w-52" /><Skeleton className="h-4 w-80 max-w-full" /></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-28 w-full" />)}</div>
        <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]"><Skeleton className="h-80 w-full" /><Skeleton className="h-80 w-full" /></div>
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, index) => <Skeleton key={index} className="h-16 w-full" />)}</div>
      </div>
    </main>
  );
}
