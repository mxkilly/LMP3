"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useWishlist } from "@/context/WishlistContext";
import ProductGrid from "@/components/products/ProductGrid";
import type { Product } from "@/types";

export default function WishlistPage() {
  const { items } = useWishlist();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (items.length === 0) {
      setProducts([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all(
      items.map((id) =>
        fetch(`/api/products/${id}`)
          .then((r) => r.json())
          .then(({ product }) => product)
      )
    )
      .then((results) => setProducts(results.filter(Boolean)))
      .finally(() => setLoading(false));
  }, [items]);

  return (
    <div className="container-store py-8">
      <h1 className="section-heading mb-6">
        My Wishlist
        {items.length > 0 && (
          <span className="ml-3 text-sm font-normal text-gray-500">
            ({items.length} items)
          </span>
        )}
      </h1>

      {items.length === 0 && !loading ? (
        <div className="py-20 text-center">
          <Heart size={64} className="mx-auto text-gray-200 mb-4" />
          <p className="text-xl font-bold text-gray-800 mb-2">
            No saved items yet
          </p>
          <p className="text-gray-500 text-sm mb-8">
            Heart your favourite pieces to save them here
          </p>
          <Link href="/shop" className="btn-primary">
            Start Browsing
          </Link>
        </div>
      ) : (
        <ProductGrid products={products} loading={loading} />
      )}
    </div>
  );
}
