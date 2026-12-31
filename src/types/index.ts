export interface ProductImage {
  id: string;
  url: string;
  originalUrl?: string | null;
  backgroundRemoved?: boolean;
  alt?: string | null;
  position: number;
}

export interface ProductVariant {
  id: string;
  size?: string | null;
  color?: string | null;
  colorHex?: string | null;
  swatchImageUrl?: string | null;
  stock: number;
  sku?: string | null;
  price?: number | null;
}

export interface ProductSizeMeasurement {
  id: string;
  sizeLabel: string;
  chestCm?: number | null;
  bustCm?: number | null;
  underbustCm?: number | null;
  waistCm?: number | null;
  hipsCm?: number | null;
  garmentLengthCm?: number | null;
  inseamCm?: number | null;
}

export interface ProductVisualizationRecord {
  id: string;
  sourceImageId: string;
  sourceVersion: string;
  presentation: "FEMALE" | "MALE";
  model: string;
  status: string;
  imageUrl?: string | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  image?: string | null;
  parentId?: string | null;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  price: number;
  comparePrice?: number | null;
  categoryId: string;
  category?: Category;
  images: ProductImage[];
  variants: ProductVariant[];
  sizeMeasurements?: ProductSizeMeasurement[];
  photoDetail?: string;
  photoColour?: string;
  occasions?: string[];
  reviews?: { rating: number; fit?: string | null }[];
  visualizations?: ProductVisualizationRecord[];
  isActive: boolean;
  isFeatured: boolean;
  isNew: boolean;
  isTrending: boolean;
  tags: string;
  fabric?: string | null;
  careGuide?: string | null;
  createdAt: Date | string;
  /**
   * Approved-review rollup for card surfaces. Optional and nullable so pages
   * that do not fetch it simply render no stars, rather than an empty rating.
   */
  ratingSummary?: { average: number; count: number } | null;
}

export interface CartItem {
  id: string;
  product: Product;
  productId: string;
  variantId?: string | null;
  variant?: ProductVariant | null;
  quantity: number;
  size?: string;
  color?: string;
}

export interface Cart {
  items: CartItem[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  couponCode?: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  name: string;
  price: number;
  size?: string | null;
  color?: string | null;
  quantity: number;
  imageUrl?: string | null;
}

export interface Order {
  id: string;
  orderNumber: string;
  name: string;
  email: string;
  phone: string;
  whatsappUpdatesOptIn?: boolean;
  address: string;
  city: string;
  region: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  deliveryMethod: string;
  status: string;
  couponCode?: string | null;
  giftCardCode?: string | null;
  giftCardAmount?: number;
  notes?: string | null;
  createdAt: Date | string;
}

export interface CheckoutForm {
  name: string;
  email: string;
  phone: string;
  whatsappUpdatesOptIn?: boolean;
  address: string;
  city: string;
  region: string;
  deliveryMethod: string;
  paymentMethod: string;
  notes?: string;
}

export type LocalCartItem = {
  productId: string;
  variantId?: string;
  quantity: number;
  size?: string;
  color?: string;
  /** Storefront-only snapshot for an immediate cart confirmation. Server checkout remains authoritative. */
  name?: string;
  slug?: string;
  imageUrl?: string;
  unitPrice?: number;
  /** Optional, server-validated commerce attribution. Never trusted by checkout. */
  aiConversationId?: string;
  aiAttributionSource?: "AI_DIRECT_ADD" | "AI_PRODUCT_CLICK";
};
