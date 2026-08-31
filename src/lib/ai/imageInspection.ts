export const AI_IMAGE_MAX_BYTES = 4 * 1024 * 1024;
export const AI_IMAGE_MAX_DIMENSION = 4_096;
export const AI_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type AiImageMimeType = (typeof AI_IMAGE_MIME_TYPES)[number];
export type InspectedAiImage = { mimeType: AiImageMimeType; width: number; height: number };
export type AiImageInspectionResult = { ok: true; image: InspectedAiImage } | { ok: false; error: string };
const JPEG_DIMENSION_MARKERS = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function pngDimensions(bytes: Buffer): { width: number; height: number } | null {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const hasIhdr = bytes.toString("ascii", 12, 16) === "IHDR";
  const hasIend = bytes.length >= 12 && bytes.toString("ascii", bytes.length - 8, bytes.length - 4) === "IEND";
  if (bytes.length < 45 || !bytes.subarray(0, 8).equals(signature) || !hasIhdr || !hasIend) return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function jpegDimensions(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) return null;
  let offset = 2;
  while (offset + 8 < bytes.length) {
    if (bytes[offset] !== 0xff) { offset += 1; continue; }
    const marker = bytes[offset + 1];
    if (marker === 0xd9 || marker === 0xda) break;
    const segmentLength = bytes.readUInt16BE(offset + 2);
    if (segmentLength < 2 || offset + 2 + segmentLength > bytes.length) return null;
    if (JPEG_DIMENSION_MARKERS.has(marker)) {
      return { height: bytes.readUInt16BE(offset + 5), width: bytes.readUInt16BE(offset + 7) };
    }
    offset += 2 + segmentLength;
  }
  return null;
}

function webpDimensions(bytes: Buffer): { width: number; height: number } | null {
  if (
    bytes.length < 30 || bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WEBP" ||
    bytes.readUInt32LE(4) + 8 > bytes.length
  ) return null;
  const kind = bytes.toString("ascii", 12, 16);
  if (kind === "VP8X") return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
  if (kind === "VP8 " && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
    return { width: bytes.readUInt16LE(26) & 0x3fff, height: bytes.readUInt16LE(28) & 0x3fff };
  }
  if (kind === "VP8L" && bytes.length >= 25 && bytes[20] === 0x2f) {
    const bits = bytes.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

export function detectAiImage(bytes: Buffer): InspectedAiImage | null {
  const png = pngDimensions(bytes);
  if (png) return { mimeType: "image/png", ...png };
  const jpeg = jpegDimensions(bytes);
  if (jpeg) return { mimeType: "image/jpeg", ...jpeg };
  const webp = webpDimensions(bytes);
  if (webp) return { mimeType: "image/webp", ...webp };
  return null;
}

export function inspectAiImage(bytes: Buffer, declaredType: string, declaredSize = bytes.length): AiImageInspectionResult {
  if (!AI_IMAGE_MIME_TYPES.includes(declaredType as AiImageMimeType)) return { ok: false, error: "Upload a JPG, PNG or WebP image." };
  if (declaredSize <= 0 || declaredSize > AI_IMAGE_MAX_BYTES || bytes.length !== declaredSize) return { ok: false, error: "Images must be no larger than 4 MiB." };
  const detected = detectAiImage(bytes);
  if (!detected || detected.mimeType !== declaredType) return { ok: false, error: "The file contents do not match a supported image type." };
  if (detected.width < 1 || detected.height < 1 || detected.width > AI_IMAGE_MAX_DIMENSION || detected.height > AI_IMAGE_MAX_DIMENSION) {
    return { ok: false, error: `Images must be at most ${AI_IMAGE_MAX_DIMENSION} × ${AI_IMAGE_MAX_DIMENSION} pixels.` };
  }
  return { ok: true, image: detected };
}
