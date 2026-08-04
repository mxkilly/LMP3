import Link from "next/link";
import ProductCard from "@/components/products/ProductCard";
import type { Product } from "@/types";

interface ProductRowProps {
  title: string;
  subtitle?: string;
  products: Product[];
  viewAllHref?: string;
  accentColor?: string;
}

export default function ProductRow({
  title,
  subtitle,
  products,
  viewAllHref,
  accentColor,
}: ProductRowProps) {
  if (products.length === 0) return null;

  return (
    <section className="py-10">
      <div className="container-store">
        <div className="flex items-end justify-between mb-6">
          <div>
            {subtitle && (
              <p
                className="text-xs font-bold uppercase tracking-[0.3em] mb-1"
                style={{ color: accentColor || "#C9A84C" }}
              >
                {subtitle}
              </p>
            )}
            <h2 className="section-heading">{title}</h2>
          </div>
          {viewAllHref && (
            <Link
              href={viewAllHref}
              className="text-xs font-bold uppercase tracking-widest text-gray-500 hover:text-brand-black border-b border-gray-300 hover:border-brand-black pb-0.5 transition-colors whitespace-nowrap"
            >
              View All →
            </Link>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {products.slice(0, 5).map((product, i) => (
            <ProductCard key={product.id} product={product} priority={i < 2} />
          ))}
        </div>
      </div>
    </section>
  );
}
