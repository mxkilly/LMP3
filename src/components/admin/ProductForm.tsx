"use client";

import { useCallback, useEffect, useRef, useState, type SetStateAction } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, Plus, Trash2, X } from "lucide-react";
import {
  countProductImages,
  createUploadedProductImage,
  hasUnresolvedProductImages,
  MAX_IMAGE_SIZE_BYTES,
  MAX_PRODUCT_IMAGES,
  serializeProductImages,
  type ProductImageRow,
} from "@/lib/productImages";
import ProductImageManager from "@/components/admin/ProductImageManager";
import { useAdminNotifications } from "@/components/admin/AdminNotifications";
import { COLOUR_SWATCHES, EDIT_TITLES, OCCASIONS } from "@/lib/styleEdits";
import { sizeTokens } from "@/lib/productVariants";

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
  size: string; color: string; colorHex: string; swatchImageUrl: string; stock: number; sku: string; price: string;
}

interface MeasurementRow {
  rowKey: string;
  sizeLabel: string; chestCm: string; bustCm: string; underbustCm: string;
  waistCm: string; hipsCm: string; garmentLengthCm: string; inseamCm: string;
}

interface ProductFormData {
  name: string; description: string; price: string; comparePrice: string;
  categoryId: string; tags: string; fabric: string; careGuide: string;
  isNew: boolean; isFeatured: boolean; isTrending: boolean; isActive: boolean;
  images: ProductImageRow[]; variants: VariantRow[]; sizeMeasurements: MeasurementRow[];
}

const EMPTY_VARIANT: VariantRow = { size: "", color: "", colorHex: "", swatchImageUrl: "", stock: 0, sku: "", price: "" };
const EMPTY_MEASUREMENT: MeasurementRow = { rowKey: "", sizeLabel: "", chestCm: "", bustCm: "", underbustCm: "", waistCm: "", hipsCm: "", garmentLengthCm: "", inseamCm: "" };
const MEASUREMENT_INPUT_KEYS = ["sizeLabel", "chestCm", "bustCm", "underbustCm", "waistCm", "hipsCm", "garmentLengthCm", "inseamCm"] as const;
const EMPTY_FORM: ProductFormData = {
  name: "", description: "", price: "", comparePrice: "",
  categoryId: "", tags: "", fabric: "", careGuide: "",
  isNew: true, isFeatured: false, isTrending: false, isActive: true,
  images: [], variants: [{ ...EMPTY_VARIANT }], sizeMeasurements: [],
};

function VariantSwatchField({
  value,
  label,
  onChange,
  onError,
}: {
  value: string;
  label: string;
  onChange: (value: string) => void;
  onError: (message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function upload(file: File) {
    if (uploading) return;
    if (!file.type.startsWith("image/") || file.size === 0 || file.size > MAX_IMAGE_SIZE_BYTES) {
      onError("Swatch images must be a supported image no larger than 4 MiB.");
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/admin/upload", { method: "POST", body });
      if (!response.ok) {
        const errorPayload = await response.json().catch(() => ({}));
        throw new Error(errorPayload.error || "Swatch upload failed.");
      }
      const payload = await response.json();
      onChange(payload.url);
      onError("");
    } catch (error) {
      onError(error instanceof Error ? error.message : "Swatch upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex min-w-52 items-center gap-2">
      <div className="relative h-10 w-10 flex-shrink-0 overflow-hidden border border-gray-200 bg-gray-50">
        {value ? <Image src={value} alt="" fill sizes="40px" className="object-cover" unoptimized /> : <ImagePlus size={15} className="absolute left-3 top-3 text-gray-300" aria-hidden="true" />}
        {uploading && <span className="absolute inset-0 flex items-center justify-center bg-white/80"><Loader2 size={14} className="animate-spin" aria-hidden="true" /></span>}
      </div>
      <div className="min-w-0 flex-1">
        <input value={value} onChange={(event) => onChange(event.target.value)} type="url" className="input-field h-9 w-full text-xs" placeholder="Image URL" aria-label={`${label} swatch image URL`} />
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); event.target.value = ""; }} />
        <div className="mt-1 flex gap-2">
          <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading} className="text-[10px] font-bold uppercase tracking-wider text-gray-500 hover:text-brand-black disabled:opacity-50">Upload</button>
          {value && <button type="button" onClick={() => onChange("")} className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wider text-red-600"><X size={10} aria-hidden="true" /> Clear</button>}
        </div>
      </div>
    </div>
  );
}

export default function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const notifications = useAdminNotifications();
  const isEdit = !!productId;

  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<ProductFormData>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [loadingProduct, setLoadingProduct] = useState(isEdit);
  const [clearingVisualizations, setClearingVisualizations] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/categories", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Unable to load categories.");
        return response.json();
      })
      .then((data) => setCategories(data.categories || data || []))
      .catch((caught) => {
        if (!(caught instanceof DOMException && caught.name === "AbortError")) setError("Unable to load categories.");
      });
    return () => controller.abort();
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

  const imageCount = countProductImages(form.images);

  const updateImages = useCallback((action: SetStateAction<ProductImageRow[]>) => {
    setForm((current) => ({
      ...current,
      images: typeof action === "function" ? action(current.images) : action,
    }));
  }, []);

  useEffect(() => {
    if (!productId) return;
    fetch(`/api/admin/products/${productId}`, { credentials: "same-origin" })
      .then((r) => {
        if (r.status === 401) {
          router.replace(`/admin/login?next=${encodeURIComponent(`/admin/products/${productId}/edit`)}`);
          return { product: null };
        }
        if (!r.ok) throw new Error("Unable to load this product.");
        return r.json();
      })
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
            ? product.images.map((i: { id?: string; url: string; originalUrl?: string | null; backgroundRemoved?: boolean; alt?: string }) =>
                createUploadedProductImage(i.url, i.alt ?? "", i.id, i)
              )
            : [],
          variants: product.variants?.length
            ? product.variants.map((v: { id: string; size?: string; color?: string; colorHex?: string; swatchImageUrl?: string; stock: number; sku?: string; price?: number | null }) => ({
                id: v.id, size: v.size ?? "", color: v.color ?? "",
                colorHex: v.colorHex ?? "", swatchImageUrl: v.swatchImageUrl ?? "", stock: v.stock ?? 0, sku: v.sku ?? "",
                price: v.price == null ? "" : String(v.price),
              }))
            : [{ ...EMPTY_VARIANT }],
          sizeMeasurements: product.sizeMeasurements?.map((row: Record<string, number | string | null>) => ({
            rowKey: String(row.id ?? crypto.randomUUID()),
            sizeLabel: String(row.sizeLabel ?? ""),
            chestCm: row.chestCm == null ? "" : String(row.chestCm),
            bustCm: row.bustCm == null ? "" : String(row.bustCm),
            underbustCm: row.underbustCm == null ? "" : String(row.underbustCm),
            waistCm: row.waistCm == null ? "" : String(row.waistCm),
            hipsCm: row.hipsCm == null ? "" : String(row.hipsCm),
            garmentLengthCm: row.garmentLengthCm == null ? "" : String(row.garmentLengthCm),
            inseamCm: row.inseamCm == null ? "" : String(row.inseamCm),
          })) ?? [],
        });
      })
      .catch((caught) => {
        const message = caught instanceof Error ? caught.message : "Unable to load this product.";
        setError(message);
        notifications.error(message);
      })
      .finally(() => setLoadingProduct(false));
  }, [notifications, productId, router]);

  function setField<K extends keyof ProductFormData>(key: K, val: ProductFormData[K]) {
    setForm((f) => ({ ...f, [key]: val }));
  }

  function setVariant(i: number, key: keyof VariantRow, val: string | number) {
    setForm((f) => {
      const variants = [...f.variants];
      variants[i] = { ...variants[i], [key]: val };
      return { ...f, variants };
    });
  }

  function setMeasurement(index: number, key: keyof MeasurementRow, value: string) {
    setForm((current) => {
      const sizeMeasurements = [...current.sizeMeasurements];
      sizeMeasurements[index] = { ...sizeMeasurements[index], [key]: value };
      return { ...current, sizeMeasurements };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (imageCount > MAX_PRODUCT_IMAGES) {
      const message = `A product can have at most ${MAX_PRODUCT_IMAGES} images.`;
      setError(message);
      notifications.error(message);
      return;
    }
    if (hasUnresolvedProductImages(form.images)) {
      const message = "Wait for image uploads to finish, or retry/remove failed images before saving.";
      setError(message);
      notifications.warning(message);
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
      images: serializeProductImages(form.images),
      variants: (() => {
        const nonEmpty = form.variants.filter((variant) =>
          Boolean(
            variant.id || variant.size.trim() || variant.color.trim() ||
            variant.swatchImageUrl.trim() || variant.sku.trim() || variant.price.trim() || variant.stock > 0
          )
        );
        const rows = nonEmpty.length ? nonEmpty : [form.variants[0] ?? { ...EMPTY_VARIANT }];
        return rows.map((variant) => ({
          ...(variant.id ? { id: variant.id } : {}),
          size: variant.size.trim() || undefined,
          color: variant.color.trim() || undefined,
          colorHex: variant.colorHex || undefined,
          swatchImageUrl: variant.swatchImageUrl.trim() || undefined,
          stock: Number(variant.stock),
          sku: variant.sku.trim() || undefined,
          price: variant.price.trim() ? Number(variant.price) : null,
        }));
      })(),
      sizeMeasurements: form.sizeMeasurements
        .filter((row) => row.sizeLabel.trim() && Object.entries(row).some(([key, value]) => key !== "sizeLabel" && key !== "rowKey" && value.trim()))
        .map((row) => ({
          sizeLabel: row.sizeLabel.trim(),
          chestCm: row.chestCm ? Number(row.chestCm) : null,
          bustCm: row.bustCm ? Number(row.bustCm) : null,
          underbustCm: row.underbustCm ? Number(row.underbustCm) : null,
          waistCm: row.waistCm ? Number(row.waistCm) : null,
          hipsCm: row.hipsCm ? Number(row.hipsCm) : null,
          garmentLengthCm: row.garmentLengthCm ? Number(row.garmentLengthCm) : null,
          inseamCm: row.inseamCm ? Number(row.inseamCm) : null,
        })),
    };

    try {
      const url = isEdit ? `/api/admin/products/${productId}` : "/api/admin/products";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        notifications.warning("Your Admin session expired. Sign in again to save this product.");
        router.replace(`/admin/login?next=${encodeURIComponent(isEdit ? `/admin/products/${productId}/edit` : "/admin/products/new")}`);
        return;
      }
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const msg = Array.isArray(data.error)
          ? data.error.map((e: { message: string }) => e.message).join(", ")
          : data.error || "Failed to save product";
        setError(msg);
        notifications.error(msg);
        return;
      }
      notifications.success(isEdit ? "Product changes saved." : "Product created.");
      router.push("/admin/products");
      router.refresh();
    } catch {
      const message = "Network error. Please try again.";
      setError(message);
      notifications.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function clearAiVisualizations() {
    if (!productId || clearingVisualizations || !window.confirm("Clear every cached AI model visualization for this product? New customer requests will generate fresh images.")) return;
    setClearingVisualizations(true);
    try {
      const response = await fetch(`/api/admin/products/${productId}/visualizations`, { method: "DELETE", credentials: "same-origin" });
      if (!response.ok) {
        const failed = await response.json().catch(() => ({}));
        throw new Error(failed.error || "Unable to clear cached visualizations.");
      }
      const payload = await response.json().catch(() => ({}));
      notifications.success(`${payload.removed ?? 0} cached visualization${payload.removed === 1 ? "" : "s"} cleared.`);
    } catch (caught) {
      notifications.error(caught instanceof Error ? caught.message : "Unable to clear cached visualizations.");
    } finally {
      setClearingVisualizations(false);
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
            <fieldset className="mt-4">
              <legend className="text-xs font-semibold">Shop by occasion</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {OCCASIONS.map(label => {
                  const tags = form.tags.split(",").map(tag => tag.trim()).filter(Boolean);
                  const rest = tags.filter(tag => tag.toLowerCase() !== label.toLowerCase());
                  const checked = rest.length !== tags.length;
                  return <button key={label} type="button" aria-pressed={checked}
                    className="min-h-10 border px-3 text-xs font-semibold aria-pressed:bg-black aria-pressed:text-white"
                    onClick={() => setField("tags", (checked ? rest : [...tags, label]).join(", "))}>{EDIT_TITLES[label]}</button>;
                })}
              </div>
            </fieldset>
            <label className="mt-4 block text-xs font-semibold">Photo colour (only for items without colour variants)
              <select className="input-field mt-1 w-full"
                value={form.tags.split(",").map(tag => tag.trim().toLowerCase()).find(tag => tag.startsWith("photo:")) || ""}
                onChange={e => setField("tags", [...form.tags.split(",").map(tag => tag.trim()).filter(tag => !/^photo:/i.test(tag)), e.target.value].filter(Boolean).join(", "))}>
                <option value="">Use original photo notes if available</option>
                {Object.keys(COLOUR_SWATCHES).map(tone => <option key={tone} value={`photo:${tone.toLowerCase()}`}>{tone}</option>)}
              </select>
            </label>
            <p className="mt-2 text-xs leading-5 text-gray-600">To style pieces together, give them the same unique tag, e.g. <code>look:city-blue</code>. Use a different tag for each outfit.</p>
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
      <ProductImageManager
        images={form.images}
        onChange={updateImages}
        onError={setError}
      />
      {/* ── Variants ── */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500 border-b pb-2">
          Variants — Sizes / Colors / Stock
        </h2>
        <div className="max-w-full overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[64rem] text-sm">
            <thead className="text-xs text-gray-500 uppercase">
              <tr>
                <th className="text-left pb-2 pr-2 font-semibold">Size</th>
                <th className="text-left pb-2 pr-2 font-semibold">Color</th>
                <th className="text-left pb-2 pr-2 font-semibold">Hex</th>
                <th className="text-left pb-2 pr-2 font-semibold">Picture swatch</th>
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
                    <VariantSwatchField
                      value={v.swatchImageUrl}
                      label={`Variant ${i + 1}`}
                      onChange={(value) => setVariant(i, "swatchImageUrl", value)}
                      onError={(message) => { setError(message); if (message) notifications.error(message); }}
                    />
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
                        className="inline-flex h-10 w-10 items-center justify-center text-gray-400 transition-colors hover:text-red-500"
                        aria-label={`Remove variant ${i + 1}`}>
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
      <section className="space-y-3">
        <div className="border-b pb-2">
          <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500">Size &amp; Fit Measurements</h2>
           <p className="mt-1 text-xs leading-relaxed text-gray-500">Optional. Add one row per size (e.g. S, then M), including sizes listed together in a variant. Enter full garment circumference in centimetres, not laid-flat width. Length and inseam are linear measurements.</p>
        </div>
        <button type="button" className="min-h-10 text-xs font-bold underline" onClick={() => {
          const labels = new Set(form.sizeMeasurements.map(row => row.sizeLabel.trim().toLowerCase()));
          const additions = form.variants.flatMap(v => sizeTokens(v.size)).filter(label => {
            if (labels.has(label.toLowerCase())) return false;
            labels.add(label.toLowerCase());
            return true;
          }).map(sizeLabel => ({ ...EMPTY_MEASUREMENT, sizeLabel, rowKey: crypto.randomUUID() }));
          if (additions.length) setField("sizeMeasurements", [...form.sizeMeasurements, ...additions]);
          else notifications.warning("Enter variant sizes first, or use the existing rows below.");
        }}>Create missing rows from listed sizes</button>
        {form.sizeMeasurements.length > 0 && (
          <div className="max-w-full overflow-x-auto overscroll-x-contain">
            <table className="w-full min-w-[68rem] text-sm">
              <thead className="text-[10px] uppercase tracking-wider text-gray-500">
                <tr>{["Size", "Chest", "Bust", "Underbust", "Waist", "Hips", "Length", "Inseam"].map((label) => <th key={label} className="pb-2 pr-2 text-left font-semibold">{label}</th>)}<th /></tr>
              </thead>
              <tbody>
                {form.sizeMeasurements.map((row, index) => (
                  <tr key={row.rowKey}>
                    {MEASUREMENT_INPUT_KEYS.map((key) => (
                       <td key={key} className="pb-2 pr-2"><input type={key === "sizeLabel" ? "text" : "number"} min={key === "sizeLabel" ? undefined : 0.1} max={key === "sizeLabel" ? undefined : 500} step={key === "sizeLabel" ? undefined : 0.1} value={row[key]} onChange={(event) => setMeasurement(index, key, event.target.value)} className={`input-field text-sm ${key === "sizeLabel" ? "w-20" : "w-28"}`} placeholder={key === "sizeLabel" ? "e.g. M" : "cm"} aria-label={`${key} for measurement row ${index + 1}`} /></td>
                    ))}
                    <td className="pb-2"><button type="button" onClick={() => setForm((current) => ({ ...current, sizeMeasurements: current.sizeMeasurements.filter((_, rowIndex) => rowIndex !== index) }))} className="inline-flex h-10 w-10 items-center justify-center text-gray-400 hover:text-red-600" aria-label={`Remove size measurement ${index + 1}`}><Trash2 size={14} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <button type="button" onClick={() => setForm((current) => ({ ...current, sizeMeasurements: [...current.sizeMeasurements, { ...EMPTY_MEASUREMENT, rowKey: crypto.randomUUID() }] }))} className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-brand-black"><Plus size={14} /> Add size measurement</button>
      </section>

      {isEdit && (
        <section className="flex flex-col gap-3 border border-gray-200 bg-gray-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-xs font-bold uppercase tracking-widest text-gray-700">AI Model Visualization Cache</h2><p className="mt-1 text-xs leading-relaxed text-gray-500">Generated images are supplementary and remain cached until the source/model changes or you clear them.</p></div>
          <button type="button" onClick={() => void clearAiVisualizations()} disabled={clearingVisualizations} className="btn-outline min-h-11 shrink-0 px-4 text-xs disabled:opacity-60">{clearingVisualizations ? "Clearing…" : "Clear AI cache"}</button>
        </section>
      )}

      {error && (
        <p className="text-red-600 text-sm bg-red-50 border border-red-200 px-4 py-2.5">{error}</p>
      )}
      <div className="grid gap-3 pb-8 sm:flex">
        <button type="submit" disabled={saving}
          className="btn-primary min-h-11 px-8 py-3 text-sm disabled:opacity-60">
          {saving ? "Saving…" : isEdit ? "Save Changes" : "Create Product"}
        </button>
        <button type="button" onClick={() => router.back()}
          className="btn-outline min-h-11 px-6 py-3 text-sm">
          Cancel
        </button>
      </div>
    </form>
  );
}
