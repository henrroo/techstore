import { buildProduct } from '../../../test/test-utils';
import { categoryCounts, filterProducts, type CatalogFilters } from './catalog';
import { catalogReducer, filtersCleared, initialCatalogState, inStockOnlyToggled, queryChanged } from './catalogSlice';

const products = [
  buildProduct({ id: 'a', name: 'Aurora ANC Headphones', priceInCents: 300, stock: 4, category: 'audio' }),
  buildProduct({
    id: 'b',
    name: 'Prism Cámara',
    description: 'Mirrorless camera',
    priceInCents: 900,
    stock: 0,
    category: 'cameras',
    highlights: ['4K video'],
  }),
  buildProduct({ id: 'c', name: 'Boom Speaker', priceInCents: 100, stock: 9, category: 'audio' }),
];

const filters = (overrides: Partial<CatalogFilters> = {}): CatalogFilters => ({
  ...initialCatalogState,
  ...overrides,
});
const ids = (list: { id: string }[]) => list.map((p) => p.id);

describe('catalog filtering', () => {
  it('keeps in-stock products first by default', () => {
    expect(ids(filterProducts(products, filters()))).toEqual(['a', 'c', 'b']);
  });

  it('searches name, description, category and highlights, ignoring case and accents', () => {
    expect(ids(filterProducts(products, filters({ query: 'CAMARA' })))).toEqual(['b']);
    expect(ids(filterProducts(products, filters({ query: '4k' })))).toEqual(['b']);
    expect(ids(filterProducts(products, filters({ query: 'audio boom' })))).toEqual(['c']);
    expect(filterProducts(products, filters({ query: 'toaster' }))).toEqual([]);
  });

  it('filters by category and stock', () => {
    expect(ids(filterProducts(products, filters({ category: 'audio' })))).toEqual(['a', 'c']);
    expect(ids(filterProducts(products, filters({ inStockOnly: true })))).toEqual(['a', 'c']);
  });

  it('sorts by price and name', () => {
    expect(ids(filterProducts(products, filters({ sort: 'price-asc' })))).toEqual(['c', 'a', 'b']);
    expect(ids(filterProducts(products, filters({ sort: 'price-desc' })))).toEqual(['b', 'a', 'c']);
    expect(ids(filterProducts(products, filters({ sort: 'name' })))).toEqual(['a', 'c', 'b']);
  });

  it('counts products per category in display order', () => {
    expect(categoryCounts(products)).toEqual([
      { category: 'audio', count: 2 },
      { category: 'cameras', count: 1 },
    ]);
  });

  it('resets every filter at once', () => {
    let state = catalogReducer(initialCatalogState, queryChanged('x'));
    state = catalogReducer(state, inStockOnlyToggled());
    expect(state).toMatchObject({ query: 'x', inStockOnly: true });
    expect(catalogReducer(state, filtersCleared())).toEqual(initialCatalogState);
  });
});
