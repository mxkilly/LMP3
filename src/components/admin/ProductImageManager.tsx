"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { GripVertical, Link2, Loader2, RotateCcw, Trash2, Upload, Wand2 } from "lucide-react";
import {
  countProductImages,
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGE_SIZE_LABEL,
  MAX_PRODUCT_IMAGES,
  type ProductImageRow,
  type ProductImageStatus,
} from "@/lib/productImages";

type ImageUpdater = React.Dispatch<React.SetStateAction<ProductImageRow[]>>;

function imageId(prefix = "image") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function fileAlt(file: File) {
  return file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
}

const STATUS_STYLE: Record<ProductImageStatus, string> = {
  pending: "bg-amber-50 text-amber-700",
  uploading: "bg-blue-50 text-blue-700",
  uploaded: "bg-green-50 text-green-700",
  failed: "bg-red-50 text-red-700",
};

function BulkDropZone({ onFiles, disabled }: { onFiles: (files: File[]) => void; disabled: boolean }) {
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function acceptFiles(files: FileList | null) {
    const images = Array.from(files ?? []).filter((file) => file.type.startsWith("image/"));
    if (images.length) onFiles(images);
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        multiple
        className="hidden"
        onChange={(event) => {
          acceptFiles(event.target.files);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          acceptFiles(event.dataTransfer.files);
        }}
        className={`flex w-full flex-col items-center justify-center gap-2 border-2 border-dashed px-4 py-6 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
          dragOver ? "border-brand-black bg-gray-50" : "border-gray-300 hover:border-gray-400"
        }`}
      >
        <Upload size={22} className="text-gray-400" aria-hidden="true" />
        <span className="text-center text-sm text-gray-500">
          <span className="font-semibold text-brand-black">Choose images</span> or drag and drop
        </span>
        <span className="text-xs text-gray-400">JPG, PNG, WebP, GIF, AVIF · {MAX_IMAGE_SIZE_LABEL} each</span>
      </button>
    </div>
  );
}

function ImageRowEditor({
  image,
  index,
  total,
  isDragging,
  isDragOver,
  onDragStart,
  onDragOver,
  onDragEnd,
  onDrop,
  onSelectFile,
  onProcessed,
  onKeepProcessed,
  onRevertProcessed,
  onRetry,
  onUrlChange,
  onAltChange,
  onRemove,
}: {
  image: ProductImageRow;
  index: number;
  total: number;
  isDragging: boolean;
  isDragOver: boolean;
  onDragStart: () => void;
  onDragOver: (event: React.DragEvent) => void;
  onDragEnd: () => void;
  onDrop: () => void;
  onSelectFile: (file: File) => void;
  onProcessed: (url: string, originalUrl: string) => void;
  onKeepProcessed: () => void;
  onRevertProcessed: () => void;
  onRetry: () => void;
  onUrlChange: (url: string) => void;
  onAltChange: (alt: string) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [urlMode, setUrlMode] = useState(Boolean(image.url && !image.previewUrl));
  const [removingBackground, setRemovingBackground] = useState(false);
  const removingBackgroundRef = useRef(false);
  const [backgroundError, setBackgroundError] = useState("");
  const previewSource = image.previewUrl || image.url;

  async function removeBackground() {
    if (removingBackgroundRef.current) return;
    const sourceUrl = image.originalUrl || image.url;
    if (!sourceUrl || image.status !== "uploaded") return;
    setBackgroundError("");
    removingBackgroundRef.current = true;
    setRemovingBackground(true);
    try {
      const response = await fetch("/api/admin/image/remove-bg", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: sourceUrl }),
      });
      if (!response.ok) {
        const errorPayload = await response.json().catch(() => ({}));
        throw new Error(errorPayload.error || "Background removal failed");
      }
      const data = await response.json();
      if (!data.url) throw new Error("Background removal did not return an image");
      onProcessed(data.url, image.originalUrl || image.url);
      setUrlMode(false);
    } catch (caught) {
      setBackgroundError(caught instanceof Error ? caught.message : "Background removal failed");
    } finally {
      removingBackgroundRef.current = false;
      setRemovingBackground(false);
    }
  }

  return (
    <article
      draggable={total > 1}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDrop={onDrop}
      className={`border bg-white p-3 transition-[border-color,opacity,background-color] ${
        isDragOver ? "border-brand-black bg-gray-50" : isDragging ? "border-gray-300 opacity-50" : "border-gray-200"
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {total > 1 && <GripVertical size={16} className="flex-shrink-0 cursor-grab text-gray-300" aria-hidden="true" />}
          <span className="truncate text-xs font-semibold text-gray-600">{index === 0 ? "Primary image" : `Image ${index + 1}`}</span>
          <span className={`flex-shrink-0 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${STATUS_STYLE[image.status]}`}>
            {image.status}
          </span>
        </div>
        <div className="flex flex-shrink-0 items-center gap-1">
          <button type="button" onClick={() => setUrlMode((current) => !current)} className="inline-flex h-9 w-9 items-center justify-center text-gray-400 hover:text-brand-black" aria-label={urlMode ? "Choose an image file" : "Enter an image URL"}>
            {urlMode ? <Upload size={15} /> : <Link2 size={15} />}
          </button>
          <button type="button" onClick={onRemove} className="inline-flex h-9 w-9 items-center justify-center text-gray-400 hover:text-red-600" aria-label={`Remove image ${index + 1}`}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <div className="flex gap-3">
        <div className="relative h-24 w-20 flex-shrink-0 overflow-hidden border border-gray-200 bg-gray-100">
          {previewSource ? (
            <Image src={previewSource} alt={image.alt || "Selected image preview"} fill sizes="80px" className="object-contain" unoptimized />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-gray-300"><Upload size={20} /></div>
          )}
          {(image.status === "uploading" || removingBackground) && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/75"><Loader2 size={18} className="animate-spin" /></div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          {urlMode ? (
            <input type="url" value={image.url} onChange={(event) => onUrlChange(event.target.value)} className="input-field w-full text-sm" placeholder="https://…" aria-label={`Image ${index + 1} URL`} />
          ) : (
            <>
              <input
                ref={inputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) onSelectFile(file);
                  event.target.value = "";
                }}
              />
              <button type="button" onClick={() => inputRef.current?.click()} disabled={image.status === "uploading"} className="inline-flex min-h-10 w-full items-center justify-center gap-2 border border-dashed border-gray-300 px-3 text-sm text-gray-600 hover:border-brand-black disabled:opacity-50">
                <Upload size={14} /> {previewSource ? "Replace image" : "Choose image"}
              </button>
            </>
          )}

          <input value={image.alt} onChange={(event) => onAltChange(event.target.value)} className="input-field w-full text-xs" placeholder="Alt text (accessibility)" aria-label={`Image ${index + 1} alt text`} />

          {image.status === "failed" && (
            <div role="alert" className="space-y-2 border border-red-100 bg-red-50 p-2 text-xs text-red-700">
              <p>{image.error || "Upload failed."}</p>
              <div className="flex flex-wrap gap-2">
                {image.file && <button type="button" onClick={onRetry} className="inline-flex min-h-9 items-center gap-1 border border-red-200 bg-white px-3 font-bold"><RotateCcw size={12} /> Retry</button>}
                <button type="button" onClick={onRemove} className="min-h-9 border border-red-200 bg-white px-3 font-bold">Remove</button>
              </div>
            </div>
          )}

          {image.status === "uploaded" && image.url && (
            <div className="space-y-2">
              {image.backgroundRemoved ? (
                <div className="border border-purple-100 bg-purple-50 p-2.5">
                  <p className="mb-2 text-xs font-semibold text-purple-900">
                    {image.processedAccepted === false ? "Processed preview — choose Keep before saving." : "Processed image kept. The original remains available."}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {image.processedAccepted === false && <button type="button" onClick={onKeepProcessed} className="min-h-9 bg-brand-black px-3 text-xs font-bold text-white">Keep processed</button>}
                    <button type="button" onClick={onRevertProcessed} className="min-h-9 border border-purple-200 bg-white px-3 text-xs font-bold text-purple-800">Revert to original</button>
                    <button type="button" onClick={removeBackground} disabled={removingBackground} className="inline-flex min-h-9 items-center gap-1.5 border border-purple-200 bg-white px-3 text-xs font-bold text-purple-800 disabled:opacity-50">
                      {removingBackground ? <Loader2 size={12} className="animate-spin" /> : <RotateCcw size={12} />} Retry removal
                    </button>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={removeBackground} disabled={removingBackground} className="inline-flex min-h-9 items-center gap-1.5 border border-purple-200 px-3 text-xs text-purple-700 hover:bg-purple-50 disabled:opacity-50">
                  {removingBackground ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />} Remove background
                </button>
              )}
              {backgroundError && <p role="alert" className="text-xs text-red-600">{backgroundError}</p>}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export default function ProductImageManager({
  images,
  onChange,
  onError,
}: {
  images: ProductImageRow[];
  onChange: ImageUpdater;
  onError: (message: string) => void;
}) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const objectUrls = useRef(new Set<string>());
  const imageCount = countProductImages(images);

  useEffect(() => () => {
    for (const url of objectUrls.current) URL.revokeObjectURL(url);
    objectUrls.current.clear();
  }, []);

  function createPreview(file: File) {
    const url = URL.createObjectURL(file);
    objectUrls.current.add(url);
    return url;
  }

  function revokePreview(url?: string) {
    if (!url || !objectUrls.current.has(url)) return;
    URL.revokeObjectURL(url);
    objectUrls.current.delete(url);
  }

  function updateImage(id: string, update: (image: ProductImageRow) => ProductImageRow) {
    onChange((current) => current.map((image) => image.id === id ? update(image) : image));
  }

  async function uploadImage(id: string, file: File, previewUrl: string) {
    updateImage(id, (image) => ({ ...image, status: "uploading", error: undefined }));
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/admin/upload", { method: "POST", body });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || `Upload failed (${response.status})`);
      updateImage(id, (image) => ({
        ...image,
        url: data.url,
        status: "uploaded",
        file: undefined,
        previewUrl: undefined,
        error: undefined,
      }));
      revokePreview(previewUrl);
    } catch (caught) {
      updateImage(id, (image) => ({
        ...image,
        status: "failed",
        error: caught instanceof Error ? caught.message : "Upload failed.",
      }));
    }
  }

  function imageFromFile(file: File): ProductImageRow {
    const previewUrl = createPreview(file);
    const validSize = file.size > 0 && file.size <= MAX_IMAGE_SIZE_BYTES;
    return {
      id: imageId("local"),
      url: "",
      alt: fileAlt(file),
      file,
      previewUrl,
      status: validSize ? "pending" : "failed",
      error: validSize ? undefined : `Image must be between 1 byte and ${MAX_IMAGE_SIZE_LABEL}.`,
    };
  }

  function selectFileForRow(id: string, file: File) {
    const row = imageFromFile(file);
    const previous = images.find((image) => image.id === id);
    revokePreview(previous?.previewUrl);
    updateImage(id, () => ({ ...row, id }));
    if (row.status === "pending") void uploadImage(id, file, row.previewUrl!);
  }

  function addFiles(files: File[]) {
    onError("");
    const available = Math.max(0, MAX_PRODUCT_IMAGES - imageCount);
    if (available === 0) {
      onError(`A product can have at most ${MAX_PRODUCT_IMAGES} images.`);
      return;
    }
    const accepted = files.slice(0, available);
    if (files.length > available) {
      onError(`${files.length - available} image${files.length - available === 1 ? " was" : "s were"} not added because the maximum is ${MAX_PRODUCT_IMAGES}.`);
    }
    const rows = accepted.map(imageFromFile);
    onChange((current) => [
      ...current.filter((image) => image.url.trim() || image.file),
      ...rows,
    ]);
    for (const row of rows) {
      if (row.status === "pending") void uploadImage(row.id, row.file!, row.previewUrl!);
    }
  }

  function removeImage(image: ProductImageRow) {
    revokePreview(image.previewUrl);
    onChange((current) => current.filter((candidate) => candidate.id !== image.id));
  }

  function changeUrl(image: ProductImageRow, url: string) {
    revokePreview(image.previewUrl);
    updateImage(image.id, (current) => ({
      ...current,
      url,
      file: undefined,
      previewUrl: undefined,
      status: url.trim() ? "uploaded" : "pending",
      error: undefined,
    }));
  }

  function moveImage(from: number, to: number) {
    if (from === to) return;
    onChange((current) => {
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  return (
    <section className="space-y-3">
      <div className="flex items-start justify-between gap-4 border-b pb-2">
        <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500">Product Images</h2>
        <div className="text-right">
          <p className="text-xs font-semibold text-gray-600" aria-live="polite">{imageCount} / {MAX_PRODUCT_IMAGES}</p>
          <p className="text-xs text-gray-400">First image is primary · Drag to reorder</p>
        </div>
      </div>

      {process.env.NEXT_PUBLIC_REMOVE_BG_ENABLED !== "true" && (
        <p className="border border-purple-100 bg-purple-50 px-3 py-2 text-xs text-purple-700">
          Background removal requires a configured provider and server key. Ask an administrator to enable the preview integration first.
        </p>
      )}

      <BulkDropZone onFiles={addFiles} disabled={imageCount >= MAX_PRODUCT_IMAGES} />

      {images.length > 0 && (
        <div className="space-y-2" aria-label="Selected product images">
          {images.map((image, index) => (
            <ImageRowEditor
              key={image.id}
              image={image}
              index={index}
              total={images.length}
              isDragging={dragIndex === index}
              isDragOver={dragOverIndex === index && dragIndex !== index}
              onDragStart={() => setDragIndex(index)}
              onDragOver={(event) => { event.preventDefault(); setDragOverIndex(index); }}
              onDragEnd={() => { setDragIndex(null); setDragOverIndex(null); }}
              onDrop={() => {
                if (dragIndex !== null) moveImage(dragIndex, index);
                setDragIndex(null);
                setDragOverIndex(null);
              }}
              onSelectFile={(file) => selectFileForRow(image.id, file)}
              onProcessed={(url, originalUrl) => updateImage(image.id, (current) => ({
                ...current,
                url,
                originalUrl,
                backgroundRemoved: true,
                processedAccepted: false,
                file: undefined,
                previewUrl: undefined,
                status: "uploaded",
                error: undefined,
              }))}
              onKeepProcessed={() => updateImage(image.id, (current) => ({ ...current, processedAccepted: true }))}
              onRevertProcessed={() => updateImage(image.id, (current) => ({
                ...current,
                url: current.originalUrl || current.url,
                originalUrl: undefined,
                backgroundRemoved: false,
                processedAccepted: true,
              }))}
              onRetry={() => image.file && void uploadImage(image.id, image.file, image.previewUrl!)}
              onUrlChange={(url) => changeUrl(image, url)}
              onAltChange={(alt) => updateImage(image.id, (current) => ({ ...current, alt }))}
              onRemove={() => removeImage(image)}
            />
          ))}
        </div>
      )}

      <button
        type="button"
        disabled={imageCount >= MAX_PRODUCT_IMAGES || images.some((image) => !image.url.trim() && !image.file)}
        onClick={() => onChange((current) => [...current, { id: imageId("url"), url: "", alt: "", status: "pending" }])}
        className="inline-flex min-h-10 items-center gap-2 text-xs font-semibold text-gray-600 hover:text-brand-black disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Link2 size={14} /> Add image by URL
      </button>
    </section>
  );
}
