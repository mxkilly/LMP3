import sharp from "sharp";

const AI_IMAGE_MAX_BYTES = 4 * 1024 * 1024;
const AI_IMAGE_MAX_DIMENSION = 4_096;
const AI_IMAGE_PROVIDER_DIMENSION = 2_048;

export type NormalizedAiImageResult =
  | { ok: true; image: { mimeType: "image/webp"; width: number; height: number; bytes: Buffer } }
  | { ok: false; error: string };

/** Fully decode, orient and re-encode an upload so malformed data and metadata never reach the provider. */
export async function normalizeAiImageBytes(bytes: Buffer): Promise<NormalizedAiImageResult> {
  try {
    const pipeline = sharp(bytes, {
      animated: false,
      failOn: "error",
      limitInputPixels: AI_IMAGE_MAX_DIMENSION * AI_IMAGE_MAX_DIMENSION,
    });
    const metadata = await pipeline.metadata();
    if (!metadata.width || !metadata.height || (metadata.pages ?? 1) !== 1) {
      return { ok: false, error: "Upload a single valid JPG, PNG or WebP image." };
    }
    const normalized = await pipeline
      .rotate()
      .resize({
        width: AI_IMAGE_PROVIDER_DIMENSION,
        height: AI_IMAGE_PROVIDER_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 88, alphaQuality: 100, smartSubsample: true })
      .toBuffer({ resolveWithObject: true });
    if (!normalized.info.width || !normalized.info.height || normalized.data.length > AI_IMAGE_MAX_BYTES) {
      return { ok: false, error: "The normalized image is too large to process safely." };
    }
    return {
      ok: true,
      image: {
        mimeType: "image/webp",
        width: normalized.info.width,
        height: normalized.info.height,
        bytes: normalized.data,
      },
    };
  } catch {
    return { ok: false, error: "The file is malformed or could not be decoded as an image." };
  }
}
