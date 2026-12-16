import type { Product } from './product.js';

export const PRODUCT_REPOSITORY = Symbol('PRODUCT_REPOSITORY');

/** Outbound port: how the domain expects to read/write products. */
export interface ProductRepositoryPort {
  findAll(): Promise<Product[]>;
  findById(id: string): Promise<Product | null>;
}
