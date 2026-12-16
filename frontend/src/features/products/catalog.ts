import type { Product, ProductCategory } from './products.types';

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  audio: 'Audio',
  wearables: 'Wearables',
  computing: 'Computing',
  mobile: 'Phones & tablets',
  gaming: 'Gaming',
  cameras: 'Cameras & drones',
  accessories: 'Accessories',
};

export type SortOrder = 'featured' | 'price-asc' | 'price-desc' | 'name';

export const SORT_LABELS: Record<SortOrder, string> = {
  featured: 'Featured',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
  name: 'Name: A to Z',
};

export interface CatalogFilters {
  query: string;
  category: ProductCategory | 'all';
  sort: SortOrder;
  inStockOnly: boolean;
}

/** Lower-cases and strips accents so "camara" finds "Cámara". */
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const matchesQuery = (product: Product, query: string) => {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalize(
    [product.name, product.description, CATEGORY_LABELS[product.category], ...product.highlights].join(' '),
  );
  return words.every((word) => haystack.includes(word));
};

const COMPARATORS: Record<SortOrder, ((a: Product, b: Product) => number) | null> = {
  featured: null,
  'price-asc': (a, b) => a.priceInCents - b.priceInCents,
  'price-desc': (a, b) => b.priceInCents - a.priceInCents,
  name: (a, b) => a.name.localeCompare(b.name),
};

/** Pure filtering + sorting of the catalog; "featured" keeps in-stock items first. */
export function filterProducts(products: Product[], filters: CatalogFilters): Product[] {
  const visible = products.filter(
    (p) =>
      (filters.category === 'all' || p.category === filters.category) &&
      (!filters.inStockOnly || p.stock > 0) &&
      matchesQuery(p, filters.query),
  );
  const compare = COMPARATORS[filters.sort] ?? ((a, b) => Number(b.stock > 0) - Number(a.stock > 0));
  return [...visible].sort(compare);
}

/** Categories present in the catalog with how many products each has, in display order. */
export function categoryCounts(products: Product[]): { category: ProductCategory; count: number }[] {
  return (Object.keys(CATEGORY_LABELS) as ProductCategory[])
    .map((category) => ({ category, count: products.filter((p) => p.category === category).length }))
    .filter(({ count }) => count > 0);
}
