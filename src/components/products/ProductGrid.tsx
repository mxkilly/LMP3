import ProductCard from "./ProductCard";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";
import ScrollReveal from "@/components/ui/ScrollReveal";
import { ShoppingBag } from "lucide-react";
import type { Product } from "@/types";

interface ProductGridProps {
  products: Product[];
  loading?: boolean;
  emptyMessage?: string;
}

export default function ProductGrid({
  products,
  loading,
  emptyMessage = "No products found.",
}: ProductGridProps) {
  if (loading) return <ProductGridSkeleton />;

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
    <ScrollReveal stagger className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
      {products.map((product, i) => (
        <ProductCard key={product.id} product={product} priority={i < 4} />
      ))}
    </ScrollReveal>
  );
}
