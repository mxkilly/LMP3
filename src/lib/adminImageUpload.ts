export const ADMIN_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
] as const;

export const ADMIN_IMAGE_ACCEPT = ADMIN_IMAGE_MIME_TYPES.join(",");
export const MAX_ADMIN_IMAGE_SIZE_BYTES = 4 * 1024 * 1024;
export const MAX_ADMIN_IMAGE_SIZE_LABEL = "4 MiB";

const ALLOWED_ADMIN_IMAGE_TYPES = new Set<string>(ADMIN_IMAGE_MIME_TYPES);

export interface AdminImageFileMetadata {
  size: number;
  type: string;
}

export function validateAdminImageFile(file: AdminImageFileMetadata): string | null {
  if (file.size === 0 || file.size > MAX_ADMIN_IMAGE_SIZE_BYTES) {
    return `Image must be between 1 byte and ${MAX_ADMIN_IMAGE_SIZE_LABEL}.`;
  }
  if (!ALLOWED_ADMIN_IMAGE_TYPES.has(file.type)) {
    return "Please select a JPG, PNG, WebP, GIF, or AVIF image.";
  }
  return null;
}

function startsWith(bytes: Uint8Array, signature: readonly number[]): boolean {
  return signature.every((byte, index) => bytes[index] === byte);
}

function containsAscii(bytes: Uint8Array, text: string): boolean {
  const signature = Array.from(text, (character) => character.charCodeAt(0));
  return bytes.some((_, start) => start + signature.length <= bytes.length && startsWith(bytes.subarray(start), signature));
}

export function matchesAdminImageSignature(bytes: Uint8Array, mimeType: string): boolean {
  switch (mimeType) {
    case "image/jpeg":
      return startsWith(bytes, [0xff, 0xd8, 0xff]);
    case "image/png":
      return startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/gif":
      return containsAscii(bytes.subarray(0, 6), "GIF87a") || containsAscii(bytes.subarray(0, 6), "GIF89a");
    case "image/webp":
      return containsAscii(bytes.subarray(0, 4), "RIFF") && containsAscii(bytes.subarray(8, 12), "WEBP");
    case "image/avif":
      return containsAscii(bytes.subarray(4, 8), "ftyp")
        && (containsAscii(bytes.subarray(8, 64), "avif") || containsAscii(bytes.subarray(8, 64), "avis"));
    default:
      return false;
  }
}
