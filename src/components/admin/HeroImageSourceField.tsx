"use client";

import { useEffect, useRef, useState } from "react";
import { ImageIcon, Link2, Loader2, RotateCcw, Trash2, Upload } from "lucide-react";
import { useAdminNotifications } from "@/components/admin/AdminNotifications";
import {
  ADMIN_IMAGE_ACCEPT,
  MAX_ADMIN_IMAGE_SIZE_LABEL,
  validateAdminImageFile,
} from "@/lib/adminImageUpload";
import { heroImageUrlSchema } from "@/lib/heroBanners";

export type HeroImageSource = "upload" | "url";

interface HeroImageSourceFieldProps {
  fieldId: string;
  savedImageUrl: string;
  value: string;
  disabled?: boolean;
  onChange: (url: string) => void;
  onUploadStateChange?: (uploading: boolean) => void;
}

function isManagedUpload(url: string): boolean {
  try {
    return new URL(url).hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

function responsePayload(request: XMLHttpRequest): { error?: string; url?: string } {
  if (request.response && typeof request.response === "object") {
    return request.response as { error?: string; url?: string };
  }
  try {
    return JSON.parse(request.responseText) as { error?: string; url?: string };
  } catch {
    return {};
  }
}

export default function HeroImageSourceField({
  fieldId,
  savedImageUrl,
  value,
  disabled = false,
  onChange,
  onUploadStateChange,
}: HeroImageSourceFieldProps) {
  const notifications = useAdminNotifications();
  const inputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef<XMLHttpRequest | null>(null);
  const previewRef = useRef<string | null>(null);
  const [source, setSource] = useState<HeroImageSource>(() => !value || isManagedUpload(value) ? "upload" : "url");
  const [urlValue, setUrlValue] = useState(value);
  const [uploadValue, setUploadValue] = useState(value);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "failed" | "uploaded">("idle");
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => {
    requestRef.current?.abort();
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  function replaceLocalPreview(file: File | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const next = file ? URL.createObjectURL(file) : null;
    previewRef.current = next;
    setLocalPreview(next);
  }

  function chooseSource(nextSource: HeroImageSource) {
    if (status === "uploading") return;
    setSource(nextSource);
    setError("");
    onChange(nextSource === "upload" ? uploadValue : urlValue);
  }

  function upload(file: File) {
    const validationError = validateAdminImageFile(file);
    if (validationError) {
      setSelectedFile(null);
      setStatus("failed");
      setError(validationError);
      notifications.error(validationError);
      return;
    }

    requestRef.current?.abort();
    replaceLocalPreview(file);
    setSelectedFile(file);
    setStatus("uploading");
    setProgress(0);
    setError("");
    onUploadStateChange?.(true);

    const request = new XMLHttpRequest();
    requestRef.current = request;
    request.open("POST", "/api/admin/upload");
    request.responseType = "json";
    request.upload.addEventListener("progress", (event) => {
      if (requestRef.current !== request || !event.lengthComputable) return;
      setProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
    });
    request.addEventListener("load", () => {
      if (requestRef.current !== request) return;
      const payload = responsePayload(request);
      requestRef.current = null;
      onUploadStateChange?.(false);
      if (request.status < 200 || request.status >= 300 || !payload.url) {
        const message = payload.error || "Hero image upload failed. Please try again.";
        setStatus("failed");
        setError(message);
        notifications.error(message);
        return;
      }
      replaceLocalPreview(null);
      setUploadValue(payload.url);
      setStatus("uploaded");
      setProgress(100);
      setError("");
      onChange(payload.url);
      notifications.success("Hero image uploaded successfully.");
    });
    request.addEventListener("error", () => {
      if (requestRef.current !== request) return;
      requestRef.current = null;
      onUploadStateChange?.(false);
      const message = "Hero image upload failed. Please try again.";
      setStatus("failed");
      setError(message);
      notifications.error(message);
    });
    request.addEventListener("abort", () => {
      if (requestRef.current !== request) return;
      requestRef.current = null;
      onUploadStateChange?.(false);
    });

    const formData = new FormData();
    formData.append("file", file);
    request.send(formData);
  }

  function removeUploadedSelection() {
    requestRef.current?.abort();
    requestRef.current = null;
    onUploadStateChange?.(false);
    replaceLocalPreview(null);
    setSelectedFile(null);
    setUploadValue(savedImageUrl);
    setStatus("idle");
    setProgress(0);
    setError("");
    onChange(savedImageUrl);
  }

  const preview = source === "upload"
    ? localPreview || uploadValue || savedImageUrl
    : urlValue || savedImageUrl;
  const hasUploadedSelection = Boolean(selectedFile || uploadValue !== savedImageUrl || status !== "idle");

  return (
    <fieldset className="space-y-3 border border-gray-200 bg-gray-50 p-3">
      <legend className="px-1 text-xs font-bold uppercase tracking-wider text-gray-600">Image Source</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className={`flex min-h-11 cursor-pointer items-center gap-2 border px-3 text-sm font-semibold ${source === "upload" ? "border-brand-black bg-white" : "border-gray-200 bg-gray-50"}`}>
          <input
            type="radio"
            name={`${fieldId}-source`}
            value="upload"
            checked={source === "upload"}
            disabled={disabled || status === "uploading"}
            onChange={() => chooseSource("upload")}
          />
          <Upload size={15} aria-hidden="true" /> Upload Image
        </label>
        <label className={`flex min-h-11 cursor-pointer items-center gap-2 border px-3 text-sm font-semibold ${source === "url" ? "border-brand-black bg-white" : "border-gray-200 bg-gray-50"}`}>
          <input
            type="radio"
            name={`${fieldId}-source`}
            value="url"
            checked={source === "url"}
            disabled={disabled || status === "uploading"}
            onChange={() => chooseSource("url")}
          />
          <Link2 size={15} aria-hidden="true" /> Use Image URL
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <div className="relative aspect-video overflow-hidden border border-gray-200 bg-white">
          {preview ? (
            // Admin previews may use an arbitrary Admin-supplied http(s) host; storefront delivery still uses next/image.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Hero image preview" className="h-full w-full object-cover object-top" />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-gray-400">
              <ImageIcon size={22} aria-hidden="true" />
              <span className="text-[10px] font-semibold uppercase tracking-wide">No image</span>
            </div>
          )}
          {status === "uploading" && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/80">
              <Loader2 className="animate-spin" size={20} aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-2">
          {source === "url" ? (
            <label htmlFor={`${fieldId}-url`} className="block text-xs font-bold uppercase tracking-wider">
              Hero image URL
              <input
                id={`${fieldId}-url`}
                required
                type="url"
                inputMode="url"
                value={urlValue}
                disabled={disabled}
                onChange={(event) => {
                  setUrlValue(event.target.value);
                  setError("");
                  onChange(event.target.value);
                }}
                onBlur={() => {
                  const result = heroImageUrlSchema.safeParse(urlValue);
                  if (!result.success) setError(result.error.errors[0]?.message || "Enter a valid HTTPS image URL.");
                }}
                className="input-field mt-1"
                placeholder="https://…"
                aria-invalid={Boolean(error)}
                aria-describedby={`${fieldId}-guidance${error ? ` ${fieldId}-error` : ""}`}
              />
            </label>
          ) : (
            <>
              <input
                ref={inputRef}
                id={`${fieldId}-file`}
                type="file"
                accept={ADMIN_IMAGE_ACCEPT}
                className="sr-only"
                aria-label="Hero image file"
                tabIndex={-1}
                disabled={disabled || status === "uploading"}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) upload(file);
                  event.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={disabled || status === "uploading"}
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragOver(false);
                  const file = event.dataTransfer.files?.[0];
                  if (file) upload(file);
                }}
                className={`flex min-h-14 w-full items-center justify-center gap-2 border border-dashed px-3 text-sm font-semibold transition-colors disabled:opacity-50 ${dragOver ? "border-brand-black bg-white" : "border-gray-300 bg-gray-50 hover:border-brand-black"}`}
              >
                {status === "uploading" ? <Loader2 className="animate-spin" size={15} aria-hidden="true" /> : <Upload size={15} aria-hidden="true" />}
                {status === "uploading" ? "Uploading…" : preview ? "Replace image" : "Choose image or drag and drop"}
              </button>
              {status === "uploading" && (
                <div className="flex items-center gap-2" aria-live="polite">
                  <progress aria-label="Hero image upload progress" value={progress} max="100" className="h-2 min-w-0 flex-1 accent-brand-pink">{progress}%</progress>
                  <span className="w-9 text-right text-xs font-semibold text-gray-600">{progress}%</span>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {status === "failed" && selectedFile && (
                  <button type="button" onClick={() => upload(selectedFile)} disabled={disabled} className="inline-flex min-h-9 items-center gap-1 border border-red-200 bg-white px-3 text-xs font-bold text-red-700">
                    <RotateCcw size={12} aria-hidden="true" /> Retry
                  </button>
                )}
                {hasUploadedSelection && (
                  <button type="button" onClick={removeUploadedSelection} disabled={disabled} className="inline-flex min-h-9 items-center gap-1 border border-gray-200 bg-white px-3 text-xs font-bold text-gray-600 hover:text-red-700">
                    <Trash2 size={12} aria-hidden="true" /> Remove uploaded selection
                  </button>
                )}
              </div>
            </>
          )}

          <p id={`${fieldId}-guidance`} className="text-xs leading-5 text-gray-500">
            JPG, PNG, WebP, GIF or AVIF · {MAX_ADMIN_IMAGE_SIZE_LABEL} maximum. Recommended 1600×900 minimum; 1920×1080 ideal. Keep important content away from the outer edges because mobile layouts crop the image.
          </p>
          {error && <p id={`${fieldId}-error`} role="alert" className="text-xs font-semibold text-red-600">{error}</p>}
          {status === "uploaded" && <p role="status" className="text-xs font-semibold text-green-700">Upload complete. Save the slide to publish this image.</p>}
        </div>
      </div>
    </fieldset>
  );
}
