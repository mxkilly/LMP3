"use client";

import { useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import Image from "next/image";
import Link from "next/link";
import { Heart, ShoppingBag, X } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/context/WishlistContext";
import {
  canQuickAddSizeDirectly,
  findExactVariant,
  resolveDirectQuickAddVariant,
  uniqueVariantValues,
} from "@/lib/productVariants";
import { formatPrice, getDiscountPercent } from "@/lib/utils";
import { productSwatchStyle } from "@/lib/productSwatches";
import { recordProductInteraction } from "@/lib/productDiscovery.client";
import { Stars } from "@/components/ui/Stars";
import type { Product, ProductVariant } from "@/types";

interface ProductCardProps {
  product: Product;
  priority?: boolean;
  imageSizes?: string;
  variant?: "default" | "strip";
}

interface QuickAddPanelProps {
  product: Product;
  selectedColor: string;
  setSelectedColor: (color: string) => void;
  addingVariantId: string | null;
  onAdd: (variant: ProductVariant) => void;
}

function QuickAddPanel({ product, selectedColor, setSelectedColor, addingVariantId, onAdd }: QuickAddPanelProps) {
  const colors = uniqueVariantValues(product.variants, "color");
  const sizes = uniqueVariantValues(product.variants, "size").map((option) => ({
    ...option,
    available: selectedColor
      ? (findExactVariant(product.variants, { size: option.value, color: selectedColor })?.stock ?? 0) > 0
      : Boolean(canQuickAddSizeDirectly(product.variants, option.value)),
  }));
  const directVariant = resolveDirectQuickAddVariant(product.variants);
  const selectedColorVariant = selectedColor
    ? findExactVariant(product.variants, { color: selectedColor })
    : undefined;
  const hasMultipleColors = colors.length > 1;

  function variantForSize(size: string) {
    if (selectedColor) return findExactVariant(product.variants, { size, color: selectedColor });
    return canQuickAddSizeDirectly(product.variants, size);
  }

  if (directVariant) {
    return (
      <button
        type="button"
        onClick={() => onAdd(directVariant)}
        disabled={addingVariantId !== null}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-sm bg-brand-black px-4 py-3 text-[11px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-pink disabled:cursor-wait disabled:opacity-70"
      >
        <ShoppingBag size={14} />
        {addingVariantId === directVariant.id ? "Adding…" : "Add to Bag"}
      </button>
    );
  }

  return (
    <div className="space-y-3">
      {colors.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-gray-600">
            Choose a color
          </legend>
          <div className="flex flex-wrap gap-2">
            {colors.map((color) => {
              const sample = product.variants.find((variant) => variant.color === color.value);
              const selected = selectedColor === color.value;
              return (
                <button
                  key={color.value}
                  type="button"
                  onClick={() => setSelectedColor(color.value)}
                  disabled={!color.available}
                  aria-label={`Choose ${color.value}`}
                  aria-pressed={selected}
                  title={color.value}
                  className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border bg-white transition-[border-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-black focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-35 ${selected ? "border-brand-black ring-2 ring-brand-pink ring-offset-1" : "border-gray-300 hover:border-brand-black"}`}
                >
                  <span
                    className="h-6 w-6 rounded-full border border-black/25 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.45)]"
                    style={productSwatchStyle(sample)}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
          <p className="sr-only" aria-live="polite">{selectedColor ? `${selectedColor} selected.` : "No color selected."}</p>
        </fieldset>
      )}

      {sizes.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-gray-600">
            {hasMultipleColors && !selectedColor ? "Select color first" : "Choose a size"}
          </legend>
          <div className="quick-add-size-grid gap-2">
            {sizes.map((size) => {
              const variant = variantForSize(size.value);
              const unavailable = !variant || variant.stock <= 0;
              return (
                <button
                  key={size.value}
                  type="button"
                  onClick={() => variant && onAdd(variant)}
                  disabled={unavailable || addingVariantId !== null}
                  className="relative min-h-11 rounded-sm border border-gray-400/50 bg-white/60 px-1.5 text-[11px] font-bold transition-colors hover:border-brand-black hover:bg-brand-black hover:text-white disabled:cursor-not-allowed disabled:bg-white/25 disabled:text-gray-400 disabled:line-through"
                >
                  {addingVariantId === variant?.id ? "…" : size.value}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {sizes.length === 0 && selectedColorVariant && selectedColorVariant.stock > 0 && (
        <button type="button" onClick={() => onAdd(selectedColorVariant)} disabled={addingVariantId !== null} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-sm bg-brand-black px-4 py-3 text-[11px] font-bold uppercase tracking-[0.16em] text-white transition-colors hover:bg-brand-pink disabled:cursor-wait disabled:opacity-70"><ShoppingBag size={14} />{addingVariantId === selectedColorVariant.id ? "Adding…" : "Add to Bag"}</button>
      )}
      {sizes.length === 0 && !selectedColorVariant && <p className="text-xs leading-relaxed text-gray-600">Choose a color to add an exact in-stock variant.</p>}
    </div>
  );
}

export default function ProductCard({
  product,
  priority,
  imageSizes = "(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw",
  variant = "default",
}: ProductCardProps) {
  const [hovered, setHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [addingVariantId, setAddingVariantId] = useState<string | null>(null);
  const colorOptions = useMemo(() => uniqueVariantValues(product.variants, "color"), [product.variants]);
  const [selectedColor, setSelectedColor] = useState(colorOptions.length === 1 ? colorOptions[0].value : "");
  const { addItem } = useCart();
  const { toggle, isWishlisted } = useWishlist();

  const wishlisted = isWishlisted(product.id);
  const discountPercent = product.comparePrice ? getDiscountPercent(product.price, product.comparePrice) : 0;
  const primaryImage = product.images[0];
  const alternateImage = product.images[1];
  const hasStock = product.variants.some((variant) => variant.stock > 0);
  const directVariant = useMemo(
    () => resolveDirectQuickAddVariant(product.variants),
    [product.variants]
  );

  function addExactVariant(variant: ProductVariant) {
    if (addingVariantId || variant.stock <= 0) return;
    setAddingVariantId(variant.id);
    const unitPrice = Number(variant.price ?? product.price);
    const item = {
      productId: product.id,
      variantId: variant.id,
      quantity: 1,
      size: variant.size ?? undefined,
      color: variant.color ?? undefined,
      name: product.name,
      slug: product.slug,
      imageUrl: primaryImage?.url,
      unitPrice,
    };
    addItem(item, { ...item, name: product.name });
    recordProductInteraction(product.id, "QUICK_ADD");
    setMobileOpen(false);
    window.setTimeout(() => setAddingVariantId(null), 700);
  }

  function toggleWishlist() {
    if (!wishlisted) recordProductInteraction(product.id, "WISHLIST_ADD");
    toggle(product.id);
  }

  function recordProductClick() {
    recordProductInteraction(product.id, "PRODUCT_CLICK");
  }

  return (
    <article
      className="product-card-layout group relative flex h-full min-w-0 flex-col product-card-hover"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="relative aspect-[3/4] overflow-hidden bg-gray-100">
        <Link href={`/product/${product.slug}`} onClick={recordProductClick} className="absolute inset-0 block" aria-label={`View ${product.name}`}>
          {primaryImage && (
            <Image
              src={primaryImage.url}
              alt={primaryImage.alt || product.name}
              fill
              priority={priority}
              quality={90}
              className={`object-contain transition-[opacity,transform] duration-300 ${hovered && alternateImage ? "scale-[1.02] opacity-0" : "scale-100 opacity-100"}`}
              sizes={imageSizes}
            />
          )}
          {alternateImage && (
            <Image
              src={alternateImage.url}
              alt=""
              fill
              quality={90}
              className={`object-contain transition-[opacity,transform] duration-300 ${hovered ? "scale-[1.02] opacity-100" : "scale-100 opacity-0"}`}
              sizes={imageSizes}
              aria-hidden="true"
            />
          )}
        </Link>

        <div className="pointer-events-none absolute left-2 top-2 z-10 flex flex-col gap-1">
          {product.isNew && <span className="badge-new">New</span>}
          {discountPercent > 0 && <span className="badge-sale">-{discountPercent}%</span>}
          {product.isTrending && !product.isNew && <span className="badge-trending">Trending</span>}
        </div>

        <button
          type="button"
          onClick={toggleWishlist}
          className={`absolute right-2 top-2 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-sm transition-[opacity,color] md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 ${wishlisted ? "text-brand-red" : "text-gray-700 hover:text-brand-red"}`}
          aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
          aria-pressed={wishlisted}
        >
          <Heart size={17} fill={wishlisted ? "currentColor" : "none"} />
        </button>

        {variant === "default" && (
          <div className="quick-add-desktop quick-add-scroll absolute inset-x-2 bottom-2 z-10 max-h-[64%] translate-y-2 overflow-y-auto overscroll-contain rounded-lg border border-white/70 bg-white/70 p-3 opacity-0 shadow-[0_18px_44px_-20px_rgba(0,0,0,0.5)] backdrop-blur-xl transition-[opacity,transform] duration-300 ease-out supports-[backdrop-filter]:bg-white/55 group-hover:translate-y-0 group-hover:scale-[1.02] group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:scale-[1.02] group-focus-within:opacity-100">
            <p className="mb-2 text-center text-[10px] font-black uppercase tracking-[0.18em] text-brand-black animate-[fadeIn_0.3s_ease-out_both]">
              Add to Bag
            </p>
            <QuickAddPanel product={product} selectedColor={selectedColor} setSelectedColor={setSelectedColor} addingVariantId={addingVariantId} onAdd={addExactVariant} />
          </div>
        )}

        {variant === "default" && directVariant ? (
          <button
            type="button"
            onClick={() => addExactVariant(directVariant)}
            disabled={addingVariantId !== null}
            aria-label={`Add ${product.name} to bag`}
            className="quick-add-touch absolute bottom-1.5 right-1.5 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-transparent text-brand-black transition-transform active:scale-95 disabled:cursor-wait disabled:text-gray-400"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white shadow-[0_3px_12px_rgba(0,0,0,0.14)]">
              <ShoppingBag size={16} aria-hidden="true" />
            </span>
          </button>
        ) : variant === "default" && !directVariant ? (
          <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                disabled={!hasStock}
                aria-label={hasStock ? `Choose options for ${product.name}` : `${product.name} is out of stock`}
                className="quick-add-touch absolute bottom-1.5 right-1.5 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-transparent text-brand-black transition-transform active:scale-95 disabled:cursor-not-allowed disabled:text-gray-400"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white shadow-[0_3px_12px_rgba(0,0,0,0.14)]">
                  <ShoppingBag size={16} aria-hidden="true" />
                </span>
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="store-dialog-overlay fixed inset-0 z-[210] bg-black/55" />
              <Dialog.Content className="store-dialog-content fixed inset-x-0 bottom-0 z-[211] max-h-[82vh] overflow-y-auto rounded-t-2xl bg-white px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 shadow-2xl focus:outline-none">
                <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-gray-300" aria-hidden="true" />
                <Dialog.Title className="pr-12 text-lg font-black uppercase tracking-tight">Add to Bag</Dialog.Title>
                <Dialog.Description className="mb-5 mt-1 text-sm text-gray-500">{product.name}</Dialog.Description>
                <Dialog.Close className="absolute right-3 top-4 flex h-11 w-11 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100" aria-label="Close quick add">
                  <X size={20} />
                </Dialog.Close>
                <QuickAddPanel product={product} selectedColor={selectedColor} setSelectedColor={setSelectedColor} addingVariantId={addingVariantId} onAdd={addExactVariant} />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        ) : null}
      </div>

      <div className={`mt-3 flex min-w-0 flex-col gap-1 px-0.5 pb-2 ${variant === "strip" ? "px-2" : ""}`}>
        {variant === "default" && colorOptions.length > 0 && (
          <div className="flex min-h-4 flex-wrap gap-1" aria-label={`${product.name} colors`}>
            {colorOptions.slice(0, 5).map((color) => {
              const sample = product.variants.find((variant) => variant.color === color.value);
              return <span key={color.value} className="h-3 w-3 rounded-full border border-gray-300" style={productSwatchStyle(sample)} title={color.value} />;
            })}
          </div>
        )}
        <Link href={`/product/${product.slug}`} onClick={recordProductClick} className="line-clamp-2 min-h-10 text-sm font-medium leading-tight text-gray-800 decoration-brand-pink underline-offset-4 hover:underline">
          {product.name}
        </Link>
        {product.ratingSummary && product.ratingSummary.count > 0 && (
          <div className="flex items-center gap-1.5">
            <Stars rating={product.ratingSummary.average} size={12} />
            <span className="text-[11px] font-medium text-gray-500">({product.ratingSummary.count})</span>
          </div>
        )}
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="font-bold text-brand-black">{formatPrice(product.price)}</span>
          {product.comparePrice && <span className="text-xs text-gray-400 line-through">{formatPrice(product.comparePrice)}</span>}
          {discountPercent > 0 && <span className="text-[10px] font-bold text-brand-red">{discountPercent}% OFF</span>}
        </div>
        {variant === "strip" && directVariant && (
          <button
            key="strip-add"
            type="button"
            onClick={() => addExactVariant(directVariant)}
            disabled={addingVariantId !== null}
            className="mt-2.5 w-full flex min-h-10 items-center justify-center gap-2 rounded-sm bg-brand-black px-3 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-brand-pink disabled:opacity-70"
          >
            <ShoppingBag size={13} /> Add to Bag
          </button>
        )}
      </div>
    </article>
  );
}
