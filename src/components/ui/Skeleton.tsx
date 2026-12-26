import { cn } from "@/lib/utils";
import { productGridClassName, type ProductGridColumns, type ProductGridDensity } from "@/lib/productGridLayout";

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn("lampsi-skeleton rounded-sm", className)}
      aria-hidden="true"
    />
  );
}

export function BrandedMediaSkeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn("lampsi-skeleton relative", className)}
      aria-hidden="true"
    >
      <span
        data-brand-watermark="LAMPSI"
        className="lampsi-skeleton-mark absolute inset-0 flex items-center justify-center text-[clamp(1rem,3vw,1.75rem)] font-light tracking-[-0.06em] text-neutral-400/70"
      >
        LAM<span className="font-black">PSI</span>
      </span>
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="lampsi-skeleton-card flex min-w-0 flex-col gap-3" data-testid="product-card-skeleton">
      <BrandedMediaSkeleton className="aspect-[3/4] w-full rounded-sm" />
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
