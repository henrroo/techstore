export interface Product {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly description: string;
  /** Price in the smallest currency unit (COP cents). */
  readonly priceInCents: number;
  readonly currency: string;
  readonly stock: number;
  readonly imageUrl: string;
}

export const isInStock = (product: Product, quantity = 1): boolean =>
  quantity > 0 && product.stock >= quantity;
