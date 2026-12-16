import type { Product } from '../../modules/products/domain/product.js';

export type ProductSeed = Omit<Product, 'id'>;

const gallery = (key: string, count = 3): string[] =>
  Array.from(
    { length: count },
    (_, i) => `/images/catalog/${key}-${i + 1}.webp`,
  );

const seed = (
  key: string,
  product: Omit<ProductSeed, 'imageUrl' | 'images' | 'currency'>,
): ProductSeed => {
  const images = gallery(key);
  return { ...product, currency: 'COP', imageUrl: images[0], images };
};

/**
 * Dummy catalog for the tech gadgets store (generic, fictional products).
 * Prices in COP cents. Photos are free-license, credited in the README.
 */
export const PRODUCT_SEEDS: ProductSeed[] = [
  seed('headphones', {
    sku: 'TS-HP-001',
    name: 'Aurora ANC Headphones',
    description:
      'Over-ear wireless headphones with adaptive noise cancelling, plush memory-foam cushions and USB-C fast charge.',
    priceInCents: 34990000,
    stock: 12,
    category: 'audio',
    highlights: ['40h battery', 'Adaptive ANC', 'Multipoint Bluetooth'],
  }),
  seed('smartwatch', {
    sku: 'TS-SW-002',
    name: 'Pulse Smartwatch S2',
    description:
      'AMOLED fitness smartwatch with GPS, heart-rate and SpO2 sensors, sleep tracking and 100+ workout modes.',
    priceInCents: 52900000,
    stock: 8,
    category: 'wearables',
    highlights: ['7-day battery', 'Built-in GPS', '5 ATM water resistant'],
  }),
  seed('keyboard', {
    sku: 'TS-KB-003',
    name: 'Nova 75% Mechanical Keyboard',
    description:
      'Hot-swappable 75% mechanical keyboard with tactile switches, PBT keycaps, gasket mount and per-key RGB.',
    priceInCents: 41500000,
    stock: 15,
    category: 'computing',
    highlights: ['Hot-swappable', 'Tri-mode wireless', 'PBT keycaps'],
  }),
  seed('earbuds', {
    sku: 'TS-EB-004',
    name: 'Echo Buds Pro',
    description:
      'True wireless earbuds with ANC, transparency mode, a wireless charging case and IPX5 sweat resistance.',
    priceInCents: 27990000,
    stock: 20,
    category: 'audio',
    highlights: ['30h with case', 'Wireless charging', 'IPX5'],
  }),
  seed('speaker', {
    sku: 'TS-SP-005',
    name: 'Boom Mini Speaker',
    description:
      'Portable Bluetooth speaker with 360° sound, deep passive bass and a rugged fabric shell that floats.',
    priceInCents: 19900000,
    stock: 5,
    category: 'audio',
    highlights: ['18h playtime', 'IP67', 'Stereo pairing'],
  }),
  seed('powerbank', {
    sku: 'TS-PB-006',
    name: 'Volt 20K Power Bank',
    description:
      '20,000 mAh power bank with 65W USB-C PD output, able to charge a laptop, phone and watch at once.',
    priceInCents: 15990000,
    stock: 25,
    category: 'accessories',
    highlights: ['65W USB-C PD', '3 devices at once', 'Flight safe'],
  }),
  seed('microphone', {
    sku: 'TS-MC-007',
    name: 'Cast USB Studio Microphone',
    description:
      'Cardioid condenser microphone for podcasts and streaming, with zero-latency monitoring and a tap-to-mute top.',
    priceInCents: 32900000,
    stock: 9,
    category: 'audio',
    highlights: ['24-bit / 96 kHz', 'Plug and play USB-C', 'Shock mount'],
  }),
  seed('mouse', {
    sku: 'TS-MS-008',
    name: 'Glide Wireless Mouse',
    description:
      'Ergonomic wireless mouse with a silent click, MagSpeed-style scroll wheel and 8K DPI optical sensor.',
    priceInCents: 14990000,
    stock: 30,
    category: 'computing',
    highlights: ['70-day battery', 'Silent clicks', '3 devices'],
  }),
  seed('monitor', {
    sku: 'TS-MN-009',
    name: 'Vista 27" 4K Monitor',
    description:
      '27-inch 4K IPS monitor with 98% DCI-P3 colour, a single-cable USB-C 90W dock and a height-adjustable stand.',
    priceInCents: 168900000,
    stock: 6,
    category: 'computing',
    highlights: ['4K IPS', 'USB-C 90W', 'HDR400'],
  }),
  seed('laptop', {
    sku: 'TS-LT-010',
    name: 'Atlas 14 Ultrabook',
    description:
      'Thin 14-inch ultrabook with a 2.8K OLED display, 16 GB RAM, 1 TB SSD and an all-day aluminium unibody.',
    priceInCents: 379900000,
    stock: 4,
    category: 'computing',
    highlights: ['2.8K OLED', '16 GB / 1 TB', '1.2 kg'],
  }),
  seed('tablet', {
    sku: 'TS-TB-011',
    name: 'Slate 11 Tablet',
    description:
      '11-inch tablet with a 120 Hz display, quad speakers and stylus support for notes, sketching and streaming.',
    priceInCents: 159900000,
    stock: 10,
    category: 'mobile',
    highlights: ['120 Hz display', 'Stylus support', '128 GB'],
  }),
  seed('smartphone', {
    sku: 'TS-PH-012',
    name: 'Orion X Smartphone',
    description:
      '6.5-inch OLED smartphone with a 50 MP triple camera, 5G and a 5,000 mAh battery with 45W charging.',
    priceInCents: 249900000,
    stock: 7,
    category: 'mobile',
    highlights: ['50 MP triple camera', '5G', '45W charging'],
  }),
  seed('controller', {
    sku: 'TS-GC-013',
    name: 'Orbit Wireless Controller',
    description:
      'Wireless gamepad for PC and mobile with hall-effect sticks, textured grips and a 40-hour rechargeable battery.',
    priceInCents: 25990000,
    stock: 18,
    category: 'gaming',
    highlights: ['Hall-effect sticks', '40h battery', 'PC and mobile'],
  }),
  seed('vr', {
    sku: 'TS-VR-014',
    name: 'Lumen VR Headset',
    description:
      'Standalone virtual reality headset with pancake lenses, colour passthrough and two tracked controllers.',
    priceInCents: 219900000,
    stock: 0,
    category: 'gaming',
    highlights: ['Standalone', 'Colour passthrough', '128 GB'],
  }),
  seed('camera', {
    sku: 'TS-CM-015',
    name: 'Prism M50 Mirrorless Camera',
    description:
      '24 MP mirrorless camera with in-body stabilisation, 4K60 video and a 15-45 mm kit lens for travel.',
    priceInCents: 389900000,
    stock: 5,
    category: 'cameras',
    highlights: ['24 MP sensor', '4K60 video', 'In-body stabilisation'],
  }),
  seed('drone', {
    sku: 'TS-DR-016',
    name: 'Skylark Mini Drone',
    description:
      'Foldable camera drone under 250 g with a 4K gimbal camera, 30-minute flights and obstacle sensing.',
    priceInCents: 214900000,
    stock: 3,
    category: 'cameras',
    highlights: ['Under 250 g', '4K gimbal', '30 min flights'],
  }),
];
