import { cn } from "@/lib/utils";
import { productGridClassName, type ProductGridColumns, type ProductGridDensity } from "@/lib/productGridLayout";

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn("shimmer rounded-sm", className)}
      aria-hidden="true"
    />
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="product-card-skeleton">
      <div className="shimmer relative aspect-[3/4] w-full overflow-hidden rounded-sm bg-neutral-100">
        <span className="absolute inset-0 flex items-center justify-center text-[11px] font-black uppercase tracking-[0.32em] text-neutral-400/60">
          LAMPSI
        </span>
      </div>
      <Skeleton className="h-3 w-4/5" />
      <Skeleton className="h-3 w-2/5" />
      <div className="flex gap-1.5">
        <Skeleton className="h-3 w-3 rounded-full" />
        <Skeleton className="h-3 w-3 rounded-full" />
        <Skeleton className="h-3 w-3 rounded-full" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8, columns = 4, density }: { count?: number; columns?: ProductGridColumns; density?: ProductGridDensity }) {
  return (
    <div className={productGridClassName(columns, density)} aria-busy="true" aria-label="Loading products">
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}
