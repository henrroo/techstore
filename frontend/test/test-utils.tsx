import { render, type RenderOptions } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';
import { makeStore, type RootState } from '../src/app/store';
import type { ThunkExtra } from '../src/app/thunk-extra';
import type { CheckoutConfig, Transaction } from '../src/features/checkout/checkout.types';
import type { Product } from '../src/features/products/products.types';

/** Thunk dependencies with every side effect mocked; polling is instant. */
export const buildExtra = (overrides: Partial<ThunkExtra> = {}): ThunkExtra => ({
  checkoutApi: {
    getConfig: jest.fn().mockResolvedValue(buildConfig()),
    createTransaction: jest.fn().mockResolvedValue(buildTransaction()),
    pay: jest.fn().mockResolvedValue(buildTransaction({ payment: buildPayment() })),
    getTransaction: jest
      .fn()
      .mockResolvedValue(buildTransaction({ status: 'APPROVED', payment: buildPayment() })),
  },
  tokenizeCard: jest
    .fn()
    .mockResolvedValue({ token: 'tok_test_123456789', brand: 'VISA', lastFour: '4242' }),
  sleep: jest.fn().mockResolvedValue(undefined),
  pollIntervalMs: 0,
  maxPollAttempts: 3,
  ...overrides,
});

export function renderWithStore(
  ui: ReactElement,
  {
    preloadedState,
    extra = buildExtra(),
    ...options
  }: { preloadedState?: Partial<RootState>; extra?: ThunkExtra } & RenderOptions = {},
) {
  const store = makeStore(preloadedState, extra);
  return { store, extra, ...render(<Provider store={store}>{ui}</Provider>, options) };
}

export const buildProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'p-1',
  sku: 'TS-HP-001',
  name: 'Aurora ANC Headphones',
  description: 'Noise cancelling headphones',
  priceInCents: 34990000,
  currency: 'COP',
  stock: 12,
  imageUrl: '/images/catalog/headphones-1.webp',
  images: ['/images/catalog/headphones-1.webp', '/images/catalog/headphones-2.webp'],
  category: 'audio',
  highlights: ['40h battery', 'Adaptive ANC'],
  ...overrides,
});

export const buildConfig = (overrides: Partial<CheckoutConfig> = {}): CheckoutConfig => ({
  currency: 'COP',
  baseFeeInCents: 300000,
  deliveryFeeInCents: 1000000,
  terms: { endUserPolicyUrl: 'https://terms.test', personalDataAuthUrl: 'https://data.test' },
  paymentGateway: { publicKey: 'pub_test_x', apiUrl: 'https://gateway.test/v1' },
  ...overrides,
});

export const buildPayment = () => ({ method: 'CARD', cardBrand: 'VISA', cardLastFour: '4242' });

export const buildTransaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 'tx-1',
  reference: 'TS-20261216-abcdef123456',
  status: 'PENDING',
  statusMessage: null,
  productId: 'p-1',
  quantity: 1,
  amounts: {
    unitPriceInCents: 34990000,
    productAmountInCents: 34990000,
    baseFeeInCents: 300000,
    deliveryFeeInCents: 1000000,
    totalAmountInCents: 36290000,
    currency: 'COP',
  },
  payment: null,
  createdAt: '2026-12-16T10:00:00.000Z',
  finalizedAt: null,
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
