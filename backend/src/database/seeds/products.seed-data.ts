import type { Product } from '../../modules/products/domain/product.js';

export type ProductSeed = Omit<Product, 'id'>;

/** Dummy catalog for the tech gadgets store. Prices in COP cents. */
export const PRODUCT_SEEDS: ProductSeed[] = [
  {
    sku: 'TS-HP-001',
    name: 'Aurora ANC Headphones',
    description:
      'Over-ear wireless headphones with adaptive noise cancelling, 40h battery and USB-C fast charge.',
    priceInCents: 34990000,
    currency: 'COP',
    stock: 12,
    imageUrl: '/images/products/headphones.webp',
  },
  {
    sku: 'TS-SW-002',
    name: 'Pulse Smartwatch S2',
    description:
      'AMOLED fitness smartwatch with GPS, heart-rate and SpO2 sensors, 7-day battery and 5 ATM water resistance.',
    priceInCents: 52900000,
    currency: 'COP',
    stock: 8,
    imageUrl: '/images/products/smartwatch.webp',
  },
  {
    sku: 'TS-KB-003',
    name: 'Nova 75% Mechanical Keyboard',
    description:
      'Hot-swappable 75% mechanical keyboard with tactile switches, PBT keycaps and tri-mode connectivity.',
    priceInCents: 41500000,
    currency: 'COP',
    stock: 15,
    imageUrl: '/images/products/keyboard.webp',
  },
  {
    sku: 'TS-EB-004',
    name: 'Echo Buds Pro',
    description:
      'True wireless earbuds with ANC, transparency mode, wireless charging case and IPX5 sweat resistance.',
    priceInCents: 27990000,
    currency: 'COP',
    stock: 20,
    imageUrl: '/images/products/earbuds.webp',
  },
  {
    sku: 'TS-SP-005',
    name: 'Boom Mini Speaker',
    description:
      'Portable Bluetooth speaker with 360° sound, 18h playtime and IP67 dust and water protection.',
    priceInCents: 19900000,
    currency: 'COP',
    stock: 5,
    imageUrl: '/images/products/speaker.webp',
  },
  {
    sku: 'TS-PB-006',
    name: 'Volt 20K Power Bank',
    description:
      '20,000 mAh power bank with 65W USB-C PD output, able to charge a laptop, phone and watch at once.',
    priceInCents: 15990000,
    currency: 'COP',
    stock: 25,
    imageUrl: '/images/products/powerbank.webp',
  },
];
