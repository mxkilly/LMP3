"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ImageIcon, Loader2, Trash2, Upload } from "lucide-react";
import { MAX_IMAGE_SIZE_BYTES, MAX_IMAGE_SIZE_LABEL } from "@/lib/productImages";

interface CategoryCoverFieldProps {
  value: string;
  categoryName: string;
  onChange: (value: string) => void;
}

export default function CategoryCoverField({ value, categoryName, onChange }: CategoryCoverFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(file: File) {
    setError("");
    if (file.size === 0 || file.size > MAX_IMAGE_SIZE_BYTES) {
      setError(`Image must be between 1 byte and ${MAX_IMAGE_SIZE_LABEL}.`);
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/admin/upload", { method: "POST", body: formData });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Upload failed");
      onChange(data.url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <span className="mb-1 block text-xs font-bold uppercase tracking-widest text-gray-500">Category cover</span>
      <div className="flex items-start gap-3">
        <div className="relative h-24 w-24 flex-shrink-0 overflow-hidden border border-gray-200 bg-gray-100">
          {value ? (
            <Image src={value} alt={`${categoryName || "Category"} cover preview`} fill className="object-cover" sizes="96px" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-gray-300"><ImageIcon size={22} /></div>
          )}
          {uploading && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/80"><Loader2 className="animate-spin" size={18} /></div>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
              event.target.value = "";
            }}
          />
          <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading} className="flex w-full items-center justify-center gap-2 border border-gray-300 px-3 py-2 text-xs font-bold hover:border-brand-black disabled:opacity-50">
            {uploading ? <Loader2 className="animate-spin" size={14} /> : <Upload size={14} />}
            {value ? "Replace cover" : "Upload cover"}
          </button>
          {value && (
            <button type="button" onClick={() => onChange("")} className="flex items-center gap-1 text-xs text-red-600 hover:text-red-800">
              <Trash2 size={12} /> Remove cover
            </button>
          )}
          <p className="text-xs text-gray-400">Optional · {MAX_IMAGE_SIZE_LABEL} maximum · Vercel Blob</p>
          {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
        </div>
      </div>
    </div>
  );
}

