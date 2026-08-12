export function productSwatchStyle(variant?: {
  colorHex?: string | null;
  swatchImageUrl?: string | null;
}) {
  const swatchImageUrl = variant?.swatchImageUrl?.replace(/["'\\\r\n]/g, "");
  return {
    backgroundColor: variant?.colorHex || "#ddd",
    ...(swatchImageUrl ? {
      backgroundImage: `url("${swatchImageUrl}")`,
      backgroundPosition: "center",
      backgroundRepeat: "no-repeat",
      backgroundSize: "cover",
    } : {}),
  };
}
