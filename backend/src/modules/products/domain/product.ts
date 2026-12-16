export const PRODUCT_CATEGORIES = [
  'audio',
  'wearables',
  'computing',
  'mobile',
  'gaming',
  'cameras',
  'accessories',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export interface Product {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly description: string;
  /** Price in the smallest currency unit (COP cents). */
  readonly priceInCents: number;
  readonly currency: string;
  readonly stock: number;
  /** Cover image (also the first entry of `images`). */
  readonly imageUrl: string;
  /** Gallery, cover first. Relative paths, resolved against the CDN at the HTTP edge. */
  readonly images: readonly string[];
  readonly category: ProductCategory;
  /** Short selling points shown on the product card. */
  readonly highlights: readonly string[];
}

export const isInStock = (product: Product, quantity = 1): boolean =>
  quantity > 0 && product.stock >= quantity;
