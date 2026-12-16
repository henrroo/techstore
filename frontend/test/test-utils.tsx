import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';
import { makeStore, type RootState } from '../src/app/store';
import type { Product } from '../src/features/products/products.types';

export function renderWithStore(
  ui: ReactElement,
  { preloadedState, ...options }: { preloadedState?: Partial<RootState> } & RenderOptions = {},
) {
  const store = makeStore(preloadedState);
  return { store, ...render(<Provider store={store}>{ui}</Provider>, options) };
}

export const buildProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'p-1',
  sku: 'TS-HP-001',
  name: 'Aurora ANC Headphones',
  description: 'Noise cancelling headphones',
  priceInCents: 34990000,
  currency: 'COP',
  stock: 12,
  imageUrl: '/images/products/headphones.webp',
  ...overrides,
});

/** Minimal fetch Response double. */
export const jsonResponse = (body: unknown, init: { status?: number; statusText?: string } = {}) =>
  ({
    ok: (init.status ?? 200) < 400,
    status: init.status ?? 200,
    statusText: init.statusText ?? 'OK',
    json: () => Promise.resolve(body),
  }) as Response;
