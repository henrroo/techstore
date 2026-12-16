export type ProductCategory =
  | 'audio'
  | 'wearables'
  | 'computing'
  | 'mobile'
  | 'gaming'
  | 'cameras'
  | 'accessories';

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string;
  priceInCents: number;
  currency: string;
  stock: number;
  /** Cover image (first entry of `images`). */
  imageUrl: string;
  /** Gallery, cover first. */
  images: string[];
  category: ProductCategory;
  highlights: string[];
}
