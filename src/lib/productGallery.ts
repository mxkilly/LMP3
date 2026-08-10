export function nextGalleryIndex(current: number, count: number, direction: -1 | 1): number {
  if (count <= 1) return 0;
  return (current + direction + count) % count;
}
