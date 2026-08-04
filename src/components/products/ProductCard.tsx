"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Heart, ShoppingBag, Eye } from "lucide-react";
import { motion } from "motion/react";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import { formatPrice, getDiscountPercent } from "@/lib/utils";
import type { Product } from "@/types";

interface ProductCardProps {
  product: Product;
  priority?: boolean;
}

export default function ProductCard({ product, priority }: ProductCardProps) {
  const [imgIndex, setImgIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [addedToCart, setAddedToCart] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const prefersReducedMotion = useRef(false);

  const { addItem } = useCart();
  const { toggle, isWishlisted } = useWishlist();
  const router = useRouter();

  const images = product.images;
  const wishlisted = isWishlisted(product.id);
  const discountPercent = product.comparePrice
    ? getDiscountPercent(product.price, product.comparePrice)
    : 0;

  useEffect(() => {
    prefersReducedMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const startSlideshow = useCallback(() => {
    if (images.length < 2 || prefersReducedMotion.current) return;
    intervalRef.current = setInterval(() => {
      setImgIndex((i) => (i + 1) % images.length);
    }, 900);
  }, [images.length]);

  const stopSlideshow = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setImgIndex(0);
  }, []);

  function handleMouseEnter() {
    setHovered(true);
    startSlideshow();
  }

  function handleMouseLeave() {
    setHovered(false);
    stopSlideshow();
  }

  function handleAddToCart(e: React.MouseEvent, size?: string) {
    e.preventDefault();
    const variant = size
      ? product.variants.find((v) => v.size === size)
      : product.variants[0];
    addItem(
      {
        productId: product.id,
        variantId: variant?.id,
        quantity: 1,
        size: variant?.size ?? undefined,
        color: variant?.color ?? undefined,
      },
      { name: product.name, size: variant?.size ?? undefined, quantity: 1 }
    );
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 1500);
  }

  function handleWishlist(e: React.MouseEvent) {
    e.preventDefault();
    toggle(product.id);
  }

  const currentImage = images[imgIndex]?.url || images[0]?.url;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-30px" }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="group relative flex flex-col product-card-hover"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Image container */}
      <div className="relative overflow-hidden bg-gray-100 aspect-[3/4]">
        <Link href={`/product/${product.slug}`} className="absolute inset-0 block">
          {currentImage && (
            <Image
              src={currentImage}
              alt={product.name}
              fill
              priority={priority}
              className="object-cover transition-all duration-300"
              style={{ transform: hovered && images.length > 1 ? "scale(1.03)" : "scale(1)" }}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              onError={() => {}}
            />
          )}
        </Link>

        {/* Image dots — show when hovered and multiple images exist */}
        {hovered && images.length > 1 && (
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-10 flex gap-1 pointer-events-none">
            {images.slice(0, 5).map((_, i) => (
              <span
                key={i}
                className={`block h-1 rounded-full transition-all duration-200 ${
                  i === imgIndex % Math.min(images.length, 5)
                    ? "w-4 bg-white"
                    : "w-1 bg-white/50"
                }`}
              />
            ))}
          </div>
        )}

        {/* Badges */}
        <div className="absolute top-2 left-2 flex flex-col gap-1 pointer-events-none">
          {product.isNew && <span className="badge-new">New</span>}
          {discountPercent > 0 && <span className="badge-sale">-{discountPercent}%</span>}
          {product.isTrending && !product.isNew && <span className="badge-trending">Trending</span>}
        </div>

        {/* Action buttons */}
        <div className="absolute right-2 top-2 z-10 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={handleWishlist}
            className={`flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md transition-colors cursor-pointer ${
              wishlisted ? "text-brand-red" : "text-gray-600 hover:text-brand-red"
            }`}
            aria-label="Add to wishlist"
          >
            <Heart size={15} fill={wishlisted ? "currentColor" : "none"} />
          </button>
          <button
            type="button"
            onClick={() => router.push(`/product/${product.slug}`)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md text-gray-600 hover:text-brand-black transition-colors cursor-pointer"
            aria-label="Quick view"
          >
            <Eye size={15} />
          </button>
        </div>

        {/* Add to Bag overlay — FashionNova style with size selector */}
        <div className="absolute bottom-0 left-0 right-0 z-10 translate-y-full group-hover:translate-y-0 transition-transform duration-250 ease-out">
          {(() => {
            const sizes = [...new Set(
              product.variants
                .filter((v) => v.size)
                .map((v) => v.size!)
            )];
            const hasSizes = sizes.length > 0;

            if (!hasSizes) {
              return (
                <button
                  type="button"
                  onClick={handleAddToCart}
                  className={`w-full py-3 text-[11px] font-bold uppercase tracking-[0.18em] transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                    addedToCart ? "bg-green-600 text-white" : "bg-white text-brand-black hover:bg-brand-pink hover:text-white"
                  }`}
                >
                  <ShoppingBag size={13} />
                  {addedToCart ? "Added to Bag!" : "Add to Bag"}
                </button>
              );
            }

            return (
              <div className="bg-white/95 backdrop-blur-sm border-t border-gray-100">
                <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-gray-500 text-center pt-2 pb-1 px-2">
                  Add to Bag
                </p>
                <div className="flex flex-wrap gap-1 justify-center px-2 pb-2">
                  {sizes.map((size) => {
                    const variant = product.variants.find((v) => v.size === size);
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          if (!variant) return;
                          addItem(
                            {
                              productId: product.id,
                              variantId: variant.id,
                              quantity: 1,
                              size: variant.size ?? undefined,
                              color: variant.color ?? undefined,
                            },
                            { name: product.name, size: variant.size ?? undefined, quantity: 1 }
                          );
                          setAddedToCart(true);
                          setTimeout(() => setAddedToCart(false), 1400);
                        }}
                        className={`min-w-[32px] h-7 px-1.5 text-[10px] font-bold border transition-all duration-150 cursor-pointer ${
                          addedToCart
                            ? "border-green-500 bg-green-500 text-white"
                            : "border-gray-300 text-gray-800 hover:border-brand-black hover:bg-brand-black hover:text-white"
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Product info */}
      <div className="mt-3 flex flex-col gap-1">
        {product.variants.some((v) => v.colorHex) && (
          <div className="flex gap-1">
            {[...new Map(product.variants.filter(v => v.colorHex).map(v => [v.color, v])).values()]
              .slice(0, 5)
              .map((v) => (
                <button
                  key={v.id}
                  type="button"
                  className="h-3 w-3 rounded-full border border-gray-300 ring-offset-1 hover:ring-1 hover:ring-gray-400 cursor-pointer"
                  style={{ backgroundColor: v.colorHex! }}
                  title={v.color ?? ""}
                />
              ))}
          </div>
        )}

        <Link
          href={`/product/${product.slug}`}
          className="text-sm font-medium text-gray-800 hover:text-brand-black line-clamp-2 leading-tight"
        >
          {product.name}
        </Link>

        <div className="flex items-center gap-2">
          <span className="font-bold text-brand-black">{formatPrice(product.price)}</span>
          {product.comparePrice && (
            <span className="text-xs text-gray-400 line-through">{formatPrice(product.comparePrice)}</span>
          )}
        </div>
      </div>
    </motion.div>
  );
}
