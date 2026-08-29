import "server-only";
import {
  AI_IMAGE_MAX_BYTES,
  AI_IMAGE_MAX_DIMENSION,
  AI_IMAGE_MIME_TYPES,
  inspectAiImage,
  type AiImageMimeType,
} from "@/lib/ai/imageInspection";
import { normalizeAiImageBytes } from "@/lib/ai/imageNormalization";

export { AI_IMAGE_MAX_BYTES, AI_IMAGE_MAX_DIMENSION, AI_IMAGE_MIME_TYPES };

export type ValidatedAiImage = {
  mimeType: AiImageMimeType;
  width: number;
  height: number;
  dataUrl: string;
};

type ImageValidationResult =
  | { ok: true; image: ValidatedAiImage }
  | { ok: false; error: string };

export async function validateAiImage(file: File): Promise<ImageValidationResult> {
  if (file.size <= 0 || file.size > AI_IMAGE_MAX_BYTES) return { ok: false, error: "Images must be no larger than 4 MiB." };
  if (!AI_IMAGE_MIME_TYPES.includes(file.type as AiImageMimeType)) return { ok: false, error: "Upload a JPG, PNG or WebP image." };
  const bytes = Buffer.from(await file.arrayBuffer());
  const inspection = inspectAiImage(bytes, file.type, file.size);
  if (!inspection.ok) return inspection;
  const normalized = await normalizeAiImageBytes(bytes);
  if (!normalized.ok) return normalized;

  return {
    ok: true,
    image: {
      mimeType: normalized.image.mimeType,
      width: normalized.image.width,
      height: normalized.image.height,
      dataUrl: `data:${normalized.image.mimeType};base64,${normalized.image.bytes.toString("base64")}`,
    },
  };
}
