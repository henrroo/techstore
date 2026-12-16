import type { Product } from './domain/product.js';

export const buildProduct = (overrides: Partial<Product> = {}): Product => ({
  id: '3f6c1a52-7d0e-4c55-9a8e-1b2c3d4e5f60',
  sku: 'TS-HP-001',
  name: 'Aurora ANC Headphones',
  description: 'Noise cancelling headphones',
  priceInCents: 34990000,
  currency: 'COP',
  stock: 12,
  imageUrl: '/images/products/headphones.svg',
  images: [
    '/images/products/headphones.svg',
    '/images/products/headphones-2.svg',
  ],
  category: 'audio',
  highlights: ['40h battery'],
  ...overrides,
});
