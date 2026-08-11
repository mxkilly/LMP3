import ProductCard from "./ProductCard";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";
import ScrollReveal from "@/components/ui/ScrollReveal";
import { ShoppingBag } from "lucide-react";
import {
  productCardImageSizes,
  productGridClassName,
  productGridColumnsForItemCount,
  productGridColumnsForDensity,
  type ProductGridColumns,
  type ProductGridDensity,
} from "@/lib/productGridLayout";
import type { Product } from "@/types";

interface ProductGridProps {
  products: Product[];
  loading?: boolean;
  emptyMessage?: string;
  columns?: ProductGridColumns;
  density?: ProductGridDensity;
  priorityCount?: number;
}

export default function ProductGrid({
  products,
  loading,
  emptyMessage = "No products found.",
  columns,
  density,
  priorityCount = 4,
}: ProductGridProps) {
  const resolvedColumns = columns ?? (density
    ? productGridColumnsForDensity(products.length || 4, density)
    : products.length > 0 ? productGridColumnsForItemCount(products.length) : 4);

  if (loading) return <ProductGridSkeleton columns={resolvedColumns} density={density} />;

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <ShoppingBag size={48} className="mb-4 text-gray-200" aria-hidden="true" />
        <p className="text-xl font-bold text-gray-800 mb-2">Nothing here yet</p>
        <p className="text-gray-500 text-sm max-w-sm">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <ScrollReveal stagger className={productGridClassName(resolvedColumns, density)}>
      {products.map((product, i) => (
        <ProductCard
          key={product.id}
          product={product}
          priority={i < priorityCount}
          imageSizes={productCardImageSizes(resolvedColumns, density)}
        />
      ))}
    </ScrollReveal>
  );
}
