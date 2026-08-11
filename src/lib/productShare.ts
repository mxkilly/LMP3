export function canonicalProductUrl(origin: string, slug: string): string {
  return new URL(`/product/${encodeURIComponent(slug)}`, origin).toString();
}

export function productShareLinks(url: string, title: string) {
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(`${title} — LAMPSI`);
  return {
    whatsapp: `https://wa.me/?text=${encodedText}%20${encodedUrl}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    x: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
    snapchat: `https://www.snapchat.com/scan?attachmentUrl=${encodedUrl}`,
  };
}
