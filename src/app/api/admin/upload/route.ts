import { put } from "@vercel/blob";
import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import {
  matchesAdminImageSignature,
  MAX_ADMIN_IMAGE_SIZE_BYTES,
  validateAdminImageFile,
} from "@/lib/adminImageUpload";

export async function POST(req: NextRequest) {
  if (!(await getAdminSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: "Image storage is not configured." }, { status: 503 });
  }

  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    const validationError = validateAdminImageFile(file);
    if (validationError) {
      const status = file.size === 0 || file.size > MAX_ADMIN_IMAGE_SIZE_BYTES ? 413 : 415;
      return NextResponse.json({ error: validationError }, { status });
    }
    const signature = new Uint8Array(await file.slice(0, 64).arrayBuffer());
    if (!matchesAdminImageSignature(signature, file.type)) {
      return NextResponse.json({ error: "The file content does not match a supported image format." }, { status: 415 });
    }

    const filename = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_{2,}/g, "_");
    const blob = await put(`uploads/${filename || "image"}`, file, {
      access: "public",
      addRandomSuffix: true,
      contentType: file.type,
    });

    return NextResponse.json({ url: blob.url }, { status: 201 });
  } catch {
    console.error("[admin/upload] image upload failed");
    return NextResponse.json({ error: "Image upload failed. Please try again." }, { status: 500 });
  }
}
