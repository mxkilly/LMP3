"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Plus, Trash2, X, Upload, Wand2, Loader2, Link2, GripVertical } from "lucide-react";
import {
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGE_SIZE_LABEL,
  MAX_PRODUCT_IMAGES,
} from "@/lib/productImages";

interface Category {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  isActive: boolean;
  sortOrder: number;
  children: Category[];
}

interface VariantRow {
  id?: string;
  size: string; color: string; colorHex: string; stock: number; sku: string; price: string;
}

interface ImageRow { url: string; alt: string }

interface ProductFormData {
  name: string; description: string; price: string; comparePrice: string;
  categoryId: string; tags: string; fabric: string; careGuide: string;
  isNew: boolean; isFeatured: boolean; isTrending: boolean; isActive: boolean;
  images: ImageRow[]; variants: VariantRow[];
}

const EMPTY_VARIANT: VariantRow = { size: "", color: "", colorHex: "", stock: 0, sku: "", price: "" };
const EMPTY_IMAGE: ImageRow = { url: "", alt: "" };
const EMPTY_FORM: ProductFormData = {
  name: "", description: "", price: "", comparePrice: "",
  categoryId: "", tags: "", fabric: "", careGuide: "",
  isNew: true, isFeatured: false, isTrending: false, isActive: true,
  images: [{ ...EMPTY_IMAGE }], variants: [{ ...EMPTY_VARIANT }],
};

// ─── Single image row component ──────────────────────────────────────────────
function ImageRowEditor({
  img, index, total, isDragging, isDragOver,
  onDragStart, onDragOver, onDragEnd, onDrop,
  onChange, onRemove,
}: {
  img: ImageRow; index: number; total: number;
  isDragging: boolean; isDragOver: boolean;
  onDragStart: () => void; onDragOver: (e: React.DragEvent) => void;
  onDragEnd: () => void; onDrop: () => void;
  onChange: (key: keyof ImageRow, val: string) => void;
  onRemove: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [removingBg, setRemovingBg] = useState(false);
  const [bgError, setBgError] = useState("");
  // Default to URL mode only when there's an existing external URL (not an upload and not empty)
  const [urlMode, setUrlMode] = useState(img.url.length > 0 && !img.url.startsWith("/uploads/"));

  async function handleFileUpload(file: File) {
    if (file.size === 0 || file.size > MAX_IMAGE_SIZE_BYTES) {
      alert(`Image must be between 1 byte and ${MAX_IMAGE_SIZE_LABEL}.`);
      return;
    }
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      onChange("url", data.url);
      onChange("alt", file.name.replace(/\.[^.]+$/, "").replace(/_/g, " "));
      setUrlMode(false);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleRemoveBg() {
    if (!img.url) return;
    setBgError("");
    setRemovingBg(true);
    try {
      const res = await fetch("/api/admin/image/remove-bg", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: img.url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      // data.dataUrl is a base64 PNG — upload it as a file
      const blob = await (await fetch(data.dataUrl)).blob();
      const file = new File([blob], `bg-removed-${Date.now()}.png`, { type: "image/png" });
      await handleFileUpload(file);
    } catch (e) {
      setBgError(e instanceof Error ? e.message : "Background removal failed");
    } finally {
      setRemovingBg(false);
    }
  }

  return (
    <div
      draggable={total > 1}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDrop={onDrop}
      className={`border p-3 space-y-2 bg-white transition-all ${
        isDragOver ? "border-brand-black bg-gray-50 scale-[1.01]" : isDragging ? "border-gray-300 opacity-50" : "border-gray-200"
      }`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {total > 1 && (
            <span className="cursor-grab active:cursor-grabbing text-gray-300 hover:text-gray-500 transition-colors">
              <GripVertical size={14} />
            </span>
          )}
          <span className="text-xs font-semibold text-gray-500">
            {index === 0 ? "Primary image" : `Image ${index + 1}`}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setUrlMode((v) => !v)}
            title={urlMode ? "Switch to file upload" : "Switch to URL"}
            className="p-1 text-gray-400 hover:text-brand-black transition-colors cursor-pointer"
          >
            {urlMode ? <Upload size={13} /> : <Link2 size={13} />}
          </button>
          {total > 1 && (
            <button type="button" onClick={onRemove} className="p-1 text-gray-300 hover:text-red-500 transition-colors cursor-pointer">
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-3">
        {/* Preview */}
        <div className="relative flex-shrink-0 w-16 h-20 bg-gray-100 border border-gray-200 overflow-hidden">
          {img.url ? (
            <Image
              src={img.url}
              alt={img.alt || "preview"}
              fill
              className="object-cover"
              sizes="64px"
              unoptimized
              onError={() => {}}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-gray-300">
              <Upload size={20} />
            </div>
          )}
          {(uploading || removingBg) && (
            <div className="absolute inset-0 bg-white/80 flex items-center justify-center">
              <Loader2 size={18} className="animate-spin text-brand-black" />
            </div>
          )}
        </div>

        {/* Input area */}
        <div className="flex-1 space-y-2">
          {urlMode ? (
            <input
              type="url"
              className="input-field w-full text-sm"
              value={img.url}
              onChange={(e) => { onChange("url", e.target.value); }}
              placeholder="https://images.unsplash.com/photo-..."
            />
          ) : (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="w-full border-2 border-dashed border-gray-300 hover:border-brand-black py-2.5 text-sm text-gray-500 hover:text-brand-black transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Upload size={14} />
                {uploading ? "Uploading…" : img.url ? "Replace image" : "Choose image file"}
              </button>
              {img.url && (
                <p className="text-xs text-gray-400 truncate">{img.url}</p>
              )}
            </>
          )}

          <input
            className="input-field w-full text-xs"
            value={img.alt}
            onChange={(e) => onChange("alt", e.target.value)}
            placeholder="Alt text (accessibility)"
          />

          {/* Remove background button */}
          {img.url && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRemoveBg}
                disabled={removingBg || uploading}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 border border-purple-200 text-purple-700 hover:bg-purple-50 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {removingBg ? <Loader2 size={11} className="animate-spin" /> : <Wand2 size={11} />}
                {removingBg ? "Removing bg…" : "Remove background"}
              </button>
              {bgError && <p className="text-xs text-red-500">{bgError}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Bulk drop zone ──────────────────────────────────────────────────────────
function BulkDropZone({ onFiles }: { onFiles: (files: File[]) => void }) {
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files).filter((f) =>
      f.type.startsWith("image/")
    );
    if (files.length) onFiles(files);
  }

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      className={`border-2 border-dashed rounded-sm cursor-pointer flex flex-col items-center justify-center gap-2 py-6 px-4 transition-colors ${
        dragOver ? "border-brand-black bg-gray-50" : "border-gray-300 hover:border-gray-400"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length) onFiles(files);
          e.target.value = "";
        }}
      />
      <Upload size={22} className="text-gray-400" />
      <p className="text-sm text-gray-500 text-center">
        <span className="font-semibold text-brand-black">Click to upload</span> or drag &amp; drop images here
      </p>
      <p className="text-xs text-gray-400">JPG, PNG, WebP, GIF, AVIF — up to {MAX_IMAGE_SIZE_LABEL} each · Multiple files OK</p>
    </div>
  );
}

// ─── Main ProductForm ─────────────────────────────────────────────────────────
export default function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const isEdit = !!productId;

  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<ProductFormData>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loadingProduct, setLoadingProduct] = useState(isEdit);
  const [dragIndex, setDragIndex]   = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [bulkUploading, setBulkUploading] = useState(false);

  async function handleBulkFiles(files: File[]) {
    const existingCount = form.images.filter((image) => image.url.trim()).length;
    const available = Math.max(0, MAX_PRODUCT_IMAGES - existingCount);
    if (available === 0) {
      setError(`A product can have at most ${MAX_PRODUCT_IMAGES} images.`);
      return;
    }
    const withinCapacity = files.slice(0, available);
    const accepted = withinCapacity.filter((file) => file.size > 0 && file.size <= MAX_IMAGE_SIZE_BYTES);
    const rejectedForCapacity = files.length - withinCapacity.length;
    const rejectedForSize = withinCapacity.length - accepted.length;
    if (rejectedForCapacity || rejectedForSize) {
      setError([
        rejectedForCapacity ? `${rejectedForCapacity} image${rejectedForCapacity === 1 ? "" : "s"} exceeded the ${MAX_PRODUCT_IMAGES}-image limit.` : "",
        rejectedForSize ? `${rejectedForSize} image${rejectedForSize === 1 ? "" : "s"} exceeded ${MAX_IMAGE_SIZE_LABEL} or was empty.` : "",
      ].filter(Boolean).join(" "));
    }
    if (!accepted.length) return;
    setBulkUploading(true);
    const uploaded: ImageRow[] = [];
    for (const file of accepted) {
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
        const data = await res.json();
        if (res.ok) {
          uploaded.push({ url: data.url, alt: file.name.replace(/\.[^.]+$/, "").replace(/[_-]/g, " ") });
        }
      } catch { /* skip failed uploads */ }
    }
    if (uploaded.length) {
      setForm((f) => {
        // Replace the first empty slot, then append the rest
        const existing = f.images.filter((i) => i.url.trim());
        return { ...f, images: [...existing, ...uploaded] };
      });
    }
    setBulkUploading(false);
  }

  const moveImage = useCallback((from: number, to: number) => {
    if (from === to) return;
    setForm((f) => {
      const imgs = [...f.images];
      const [moved] = imgs.splice(from, 1);
      imgs.splice(to, 0, moved);
      return { ...f, images: imgs };
    });
  }, []);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then((d) => setCategories(d.categories || d || []));
  }, []);

  const categoryOptions = (() => {
    const options: Array<{ id: string; label: string }> = [];
    const visit = (nodes: Category[], depth: number) => {
      for (const category of nodes) {
        options.push({ id: category.id, label: `${"— ".repeat(depth)}${category.name}` });
        visit(category.children ?? [], depth + 1);
      }
    };
    visit(categories, 0);
    return options;
  })();

  const imageCount = form.images.filter((image) => image.url.trim()).length;

  useEffect(() => {
    if (!productId) return;
    fetch(`/api/admin/products/${productId}`)
      .then((r) => r.json())
      .then(({ product }) => {
        if (!product) return;
        setForm({
          name: product.name ?? "",
          description: product.description ?? "",
          price: String(product.price ?? ""),
          comparePrice: product.comparePrice ? String(product.comparePrice) : "",
          categoryId: product.category?.id ?? product.categoryId ?? "",
          tags: product.tags ?? "",
          fabric: product.fabric ?? "",
          careGuide: product.careGuide ?? "",
          isNew: product.isNew ?? false,
          isFeatured: product.isFeatured ?? false,
          isTrending: product.isTrending ?? false,
          isActive: product.isActive ?? true,
          images: product.images?.length
            ? product.images.map((i: { url: string; alt?: string }) => ({ url: i.url, alt: i.alt ?? "" }))
            : [{ ...EMPTY_IMAGE }],
          variants: product.variants?.length
            ? product.variants.map((v: { id: string; size?: string; color?: string; colorHex?: string; stock: number; sku?: string; price?: number | null }) => ({
                id: v.id, size: v.size ?? "", color: v.color ?? "",
                colorHex: v.colorHex ?? "", stock: v.stock ?? 0, sku: v.sku ?? "",
                price: v.price == null ? "" : String(v.price),
              }))
            : [{ ...EMPTY_VARIANT }],
        });
      })
      .finally(() => setLoadingProduct(false));
  }, [productId]);

  function setField<K extends keyof ProductFormData>(key: K, val: ProductFormData[K]) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  function setImageField(i: number, key: keyof ImageRow, val: string) {
    setForm((f) => {
      const images = [...f.images];
      images[i] = { ...images[i], [key]: val };
      return { ...f, images };
    });
  }

  function setVariant(i: number, key: keyof VariantRow, val: string | number) {
    setForm((f) => {
      const variants = [...f.variants];
      variants[i] = { ...variants[i], [key]: val };
      return { ...f, variants };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (imageCount > MAX_PRODUCT_IMAGES) {
      setError(`A product can have at most ${MAX_PRODUCT_IMAGES} images.`);
      return;
    }
    setSaving(true);

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      price: parseFloat(form.price),
      comparePrice: form.comparePrice ? parseFloat(form.comparePrice) : null,
      categoryId: form.categoryId,
      tags: form.tags.trim(),
      fabric: form.fabric.trim() || undefined,
      careGuide: form.careGuide.trim() || undefined,
      isNew: form.isNew, isFeatured: form.isFeatured,
      isTrending: form.isTrending, isActive: form.isActive,
      images: form.images.filter((i) => i.url.trim()),
      variants: (() => {
        const nonEmpty = form.variants.filter((variant) =>
          Boolean(
            variant.id || variant.size.trim() || variant.color.trim() ||
            variant.sku.trim() || variant.price.trim() || variant.stock > 0
          )
        );
        const rows = nonEmpty.length ? nonEmpty : [form.variants[0] ?? { ...EMPTY_VARIANT }];
        return rows.map((variant) => ({
          ...(variant.id ? { id: variant.id } : {}),
          size: variant.size.trim() || undefined,
          color: variant.color.trim() || undefined,
          colorHex: variant.colorHex || undefined,
          stock: Number(variant.stock),
          sku: variant.sku.trim() || undefined,
          price: variant.price.trim() ? Number(variant.price) : null,
        }));
      })(),
    };

    try {
      const url = isEdit ? `/api/admin/products/${productId}` : "/api/admin/products";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = Array.isArray(data.error)
          ? data.error.map((e: { message: string }) => e.message).join(", ")
          : data.error || "Failed to save product";
        setError(msg);
        return;
      }
      router.push("/admin/products");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loadingProduct) {
    return (
      <div className="space-y-4 max-w-3xl">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-12 bg-gray-100 shimmer rounded" />
        ))}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl space-y-8">

      {/* ── Basic info ── */}
      <section className="space-y-4">
        <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500 border-b pb-2">
          Basic Information
        </h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Product Name *</label>
            <input required className="input-field w-full" value={form.name}
              onChange={(e) => setField("name", e.target.value)}
              placeholder="e.g. Ankara Print Maxi Dress" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Price (GH₵) *</label>
            <input required type="number" min="0.01" step="0.01" className="input-field w-full"
              value={form.price} onChange={(e) => setField("price", e.target.value)}
              placeholder="120.00" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Compare Price (GH₵)</label>
            <input type="number" min="0.01" step="0.01" className="input-field w-full"
              value={form.comparePrice} onChange={(e) => setField("comparePrice", e.target.value)}
              placeholder="150.00" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Category *</label>
            <select required className="input-field w-full" value={form.categoryId}
              onChange={(e) => setField("categoryId", e.target.value)}>
              <option value="">— Select category —</option>
              {categoryOptions.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Description</label>
            <textarea rows={3} className="input-field w-full resize-none"
              value={form.description} onChange={(e) => setField("description", e.target.value)}
              placeholder="Describe the product..." />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Fabric</label>
            <input className="input-field w-full" value={form.fabric}
              onChange={(e) => setField("fabric", e.target.value)}
              placeholder="100% cotton…" />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Care Guide</label>
            <input className="input-field w-full" value={form.careGuide}
              onChange={(e) => setField("careGuide", e.target.value)}
              placeholder="Machine wash cold…" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Tags (comma-separated)</label>
            <input className="input-field w-full" value={form.tags}
              onChange={(e) => setField("tags", e.target.value)}
              placeholder="ankara, summer, trending" />
          </div>
        </div>

        <div className="flex flex-wrap gap-4 pt-1">
          {(["isActive", "isNew", "isFeatured", "isTrending"] as const).map((flag) => (
            <label key={flag} className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={form[flag]}
                onChange={(e) => setField(flag, e.target.checked)}
                className="w-4 h-4 accent-brand-black" />
              <span className="text-sm">
                {flag === "isActive" ? "Active (visible in store)" :
                 flag === "isNew"    ? "Mark as New" :
                 flag === "isFeatured" ? "Featured" : "Trending"}
              </span>
            </label>
          ))}
        </div>
      </section>

      {/* ── Images ── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between border-b pb-2">
          <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500">
            Product Images
          </h2>
          <div className="text-right">
            <p className={`text-xs font-semibold ${imageCount > MAX_PRODUCT_IMAGES ? "text-red-600" : "text-gray-500"}`} aria-live="polite">
              {imageCount} / {MAX_PRODUCT_IMAGES}
            </p>
            <p className="text-xs text-gray-400">First image = primary · Drag rows to reorder</p>
          </div>
        </div>

        {process.env.NEXT_PUBLIC_REMOVE_BG_ENABLED !== "true" && (
          <p className="text-xs text-purple-600 bg-purple-50 border border-purple-100 px-3 py-2">
            Background removal requires <code className="font-mono">REMOVE_BG_API_KEY</code> in your .env (free tier at remove.bg — 50 images/month).
          </p>
        )}

        {/* Bulk upload drop zone */}
        <div className="relative">
          <BulkDropZone onFiles={handleBulkFiles} />
          {bulkUploading && (
            <div className="absolute inset-0 bg-white/80 flex items-center justify-center gap-2">
              <Loader2 size={18} className="animate-spin text-brand-black" />
              <span className="text-sm font-semibold">Uploading…</span>
            </div>
          )}
        </div>

        {form.images.some((i) => i.url) && (
          <>
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 pt-1">
              Uploaded images — drag to reorder
            </p>
            <div className="space-y-2">
              {form.images.map((img, i) => (
                <ImageRowEditor
                  key={i}
                  img={img}
                  index={i}
                  total={form.images.length}
                  isDragging={dragIndex === i}
                  isDragOver={dragOverIdx === i && dragIndex !== i}
                  onDragStart={() => setDragIndex(i)}
                  onDragOver={(e) => { e.preventDefault(); setDragOverIdx(i); }}
                  onDragEnd={() => { setDragIndex(null); setDragOverIdx(null); }}
                  onDrop={() => {
                    if (dragIndex !== null) moveImage(dragIndex, i);
                    setDragIndex(null);
                    setDragOverIdx(null);
                  }}
                  onChange={(key, val) => setImageField(i, key, val)}
                  onRemove={() => setForm((f) => ({ ...f, images: f.images.filter((_, idx) => idx !== i) }))}
                />
              ))}
            </div>
          </>
        )}

        <button type="button"
          onClick={() => setForm((f) =>
            imageCount >= MAX_PRODUCT_IMAGES || f.images.some((image) => !image.url.trim())
              ? f
              : { ...f, images: [...f.images, { ...EMPTY_IMAGE }] }
          )}
          disabled={imageCount >= MAX_PRODUCT_IMAGES || form.images.some((image) => !image.url.trim())}
          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-brand-black transition-colors cursor-pointer mt-1 disabled:cursor-not-allowed disabled:opacity-40">
          <Plus size={14} /> Add image by URL instead
        </button>
      </section>

      {/* ── Variants ── */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500 border-b pb-2">
          Variants — Sizes / Colors / Stock
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-gray-500 uppercase">
              <tr>
                <th className="text-left pb-2 pr-2 font-semibold">Size</th>
                <th className="text-left pb-2 pr-2 font-semibold">Color</th>
                <th className="text-left pb-2 pr-2 font-semibold">Hex</th>
                <th className="text-left pb-2 pr-2 font-semibold">Stock *</th>
                <th className="text-left pb-2 pr-2 font-semibold">Variant price</th>
                <th className="text-left pb-2 pr-2 font-semibold">SKU</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody>
              {form.variants.map((v, i) => (
                <tr key={i}>
                  <td className="pr-2 pb-2">
                    <input className="input-field w-20 text-sm" value={v.size}
                      onChange={(e) => setVariant(i, "size", e.target.value)} placeholder="S, M…" />
                  </td>
                  <td className="pr-2 pb-2">
                    <input className="input-field w-28 text-sm" value={v.color}
                      onChange={(e) => setVariant(i, "color", e.target.value)} placeholder="Black" />
                  </td>
                  <td className="pr-2 pb-2">
                    <div className="flex items-center gap-1">
                      <input type="color" value={v.colorHex || "#000000"}
                        onChange={(e) => setVariant(i, "colorHex", e.target.value)}
                        className="w-8 h-9 border border-gray-200 cursor-pointer rounded-sm p-0.5" />
                      <input className="input-field w-20 text-xs font-mono" value={v.colorHex}
                        onChange={(e) => setVariant(i, "colorHex", e.target.value)}
                        placeholder="#111111" maxLength={7} />
                    </div>
                  </td>
                  <td className="pr-2 pb-2">
                    <input type="number" min="0" className="input-field w-20 text-sm"
                      value={v.stock} onChange={(e) => setVariant(i, "stock", parseInt(e.target.value) || 0)} />
                  </td>
                  <td className="pr-2 pb-2">
                    <input type="number" min="0.01" step="0.01" className="input-field w-28 text-sm"
                      value={v.price} onChange={(e) => setVariant(i, "price", e.target.value)}
                      placeholder="Uses base" aria-label={`Variant ${i + 1} price`} />
                  </td>
                  <td className="pr-2 pb-2">
                    <input className="input-field w-32 text-sm font-mono" value={v.sku}
                      onChange={(e) => setVariant(i, "sku", e.target.value)} placeholder="LMP-S-BLK" />
                  </td>
                  <td className="pb-2">
                    {form.variants.length > 1 && (
                      <button type="button"
                        onClick={() => setForm((f) => ({ ...f, variants: f.variants.filter((_, idx) => idx !== i) }))}
                        className="text-gray-300 hover:text-red-500 cursor-pointer transition-colors">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="button"
          onClick={() => setForm((f) => ({ ...f, variants: [...f.variants, { ...EMPTY_VARIANT }] }))}
          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-brand-black transition-colors cursor-pointer">
          <Plus size={14} /> Add variant row
        </button>
      </section>

      {/* ── Submit ── */}
      {error && (
        <p className="text-red-600 text-sm bg-red-50 border border-red-200 px-4 py-2.5">{error}</p>
      )}
      <div className="flex gap-3 pb-8">
        <button type="submit" disabled={saving}
          className="btn-primary px-8 py-3 text-sm disabled:opacity-60">
          {saving ? "Saving…" : isEdit ? "Save Changes" : "Create Product"}
        </button>
        <button type="button" onClick={() => router.back()}
          className="btn-outline px-6 py-3 text-sm">
          Cancel
        </button>
      </div>
    </form>
  );
}
