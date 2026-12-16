import { createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '../../app/store';
import { filterProducts, type CatalogFilters } from './catalog';

export const initialCatalogState: CatalogFilters = {
  query: '',
  category: 'all',
  sort: 'featured',
  inStockOnly: false,
};

const catalogSlice = createSlice({
  name: 'catalog',
  initialState: initialCatalogState,
  reducers: {
    queryChanged: (state, action: PayloadAction<string>) => {
      state.query = action.payload;
    },
    categoryChanged: (state, action: PayloadAction<CatalogFilters['category']>) => {
      state.category = action.payload;
    },
    sortChanged: (state, action: PayloadAction<CatalogFilters['sort']>) => {
      state.sort = action.payload;
    },
    inStockOnlyToggled: (state) => {
      state.inStockOnly = !state.inStockOnly;
    },
    filtersCleared: () => initialCatalogState,
  },
});

export const { queryChanged, categoryChanged, sortChanged, inStockOnlyToggled, filtersCleared } =
  catalogSlice.actions;
export const catalogReducer = catalogSlice.reducer;

export const selectVisibleProducts = createSelector(
  [(state: RootState) => state.products.items, (state: RootState) => state.catalog],
  filterProducts,
);

export const selectHasActiveFilters = (state: RootState) =>
  state.catalog.query.trim() !== '' || state.catalog.category !== 'all' || state.catalog.inStockOnly;
