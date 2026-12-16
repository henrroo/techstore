import { ok } from '../../shared/domain/result.js';
import type { Customer } from '../customers/domain/customer.js';
import type { CustomerRepositoryPort } from '../customers/domain/customer.repository.port.js';
import type { Delivery } from '../deliveries/domain/delivery.js';
import type { DeliveryRepositoryPort } from '../deliveries/domain/delivery.repository.port.js';
import type { ProductRepositoryPort } from '../products/domain/product.repository.port.js';
import { buildProduct } from '../products/products.spec-helpers.js';
import type {
  GatewayPayment,
  PaymentGatewayPort,
} from './domain/payment-gateway.port.js';
import type { Transaction } from './domain/transaction.js';
import type { TransactionRepositoryPort } from './domain/transaction.repository.port.js';

export const TX_ID = '0b1f6c3e-2a4d-4e5f-8a9b-1c2d3e4f5a6b';

export const buildTransaction = (
  overrides: Partial<Transaction> = {},
): Transaction => ({
  id: TX_ID,
  reference: 'TS-20261216-abcdef123456',
  productId: buildProduct().id,
  customerId: 'c-1',
  quantity: 1,
  unitPriceInCents: 34990000,
  productAmountInCents: 34990000,
  baseFeeInCents: 300000,
  deliveryFeeInCents: 1000000,
  totalAmountInCents: 36290000,
  currency: 'COP',
  status: 'PENDING',
  statusMessage: null,
  gatewayTransactionId: null,
  paymentMethodType: null,
  cardBrand: null,
  cardLastFour: null,
  createdAt: new Date('2026-12-16T10:00:00Z'),
  updatedAt: new Date('2026-12-16T10:00:00Z'),
  finalizedAt: null,
  ...overrides,
});

export const buildCustomer = (overrides: Partial<Customer> = {}): Customer => ({
  id: 'c-1',
  email: 'pedro@mail.com',
  fullName: 'Pedro Perez',
  phoneNumber: '+573001234567',
  ...overrides,
});

export const buildDelivery = (overrides: Partial<Delivery> = {}): Delivery => ({
  id: 'd-1',
  transactionId: TX_ID,
  customerId: 'c-1',
  productId: buildProduct().id,
  quantity: 1,
  status: 'PENDING',
  recipientName: 'Pedro Perez',
  phoneNumber: '+573001234567',
  addressLine1: 'Calle 10 # 43-12',
  addressLine2: null,
  city: 'Medellín',
  region: 'Antioquia',
  postalCode: '050021',
  country: 'CO',
  ...overrides,
});

export const buildGatewayPayment = (
  overrides: Partial<GatewayPayment> = {},
): GatewayPayment => ({
  id: 'gw-1',
  reference: 'TS-20261216-abcdef123456',
  status: 'PENDING',
  statusMessage: null,
  amountInCents: 36290000,
  paymentMethodType: 'CARD',
  cardBrand: 'VISA',
  cardLastFour: '4242',
  ...overrides,
});

export const mockTransactionRepo = (
  overrides: Partial<TransactionRepositoryPort> = {},
): jest.Mocked<TransactionRepositoryPort> =>
  ({
    create: jest.fn().mockResolvedValue(buildTransaction()),
    findById: jest.fn().mockResolvedValue(buildTransaction()),
    findByReference: jest.fn().mockResolvedValue(buildTransaction()),
    attachPayment: jest
      .fn()
      .mockResolvedValue(buildTransaction({ gatewayTransactionId: 'gw-1' })),
    finalize: jest.fn().mockResolvedValue('APPLIED'),
    ...overrides,
  }) as jest.Mocked<TransactionRepositoryPort>;

export const mockCustomerRepo = (
  overrides: Partial<CustomerRepositoryPort> = {},
): jest.Mocked<CustomerRepositoryPort> =>
  ({
    upsertByEmail: jest.fn().mockResolvedValue(buildCustomer()),
    findById: jest.fn().mockResolvedValue(buildCustomer()),
    ...overrides,
  }) as jest.Mocked<CustomerRepositoryPort>;

export const mockDeliveryRepo = (
  overrides: Partial<DeliveryRepositoryPort> = {},
): jest.Mocked<DeliveryRepositoryPort> =>
  ({
    findById: jest.fn().mockResolvedValue(buildDelivery()),
    findByTransactionId: jest.fn().mockResolvedValue(buildDelivery()),
    ...overrides,
  }) as jest.Mocked<DeliveryRepositoryPort>;

export const mockProductRepo = (
  overrides: Partial<ProductRepositoryPort> = {},
): jest.Mocked<ProductRepositoryPort> =>
  ({
    findAll: jest.fn().mockResolvedValue([buildProduct()]),
    findById: jest.fn().mockResolvedValue(buildProduct()),
    ...overrides,
  }) as jest.Mocked<ProductRepositoryPort>;

export const mockGateway = (
  overrides: Partial<PaymentGatewayPort> = {},
): jest.Mocked<PaymentGatewayPort> =>
  ({
    getAcceptanceTokens: jest.fn().mockResolvedValue(
      ok({
        acceptanceToken: 'acc',
        personalDataAuthToken: 'pda',
        endUserPolicyUrl: 'https://terms',
        personalDataAuthUrl: 'https://privacy',
      }),
    ),
    createCardPayment: jest.fn().mockResolvedValue(ok(buildGatewayPayment())),
    getPayment: jest.fn().mockResolvedValue(ok(buildGatewayPayment())),
    parseEvent: jest.fn().mockReturnValue(ok(buildGatewayPayment())),
    publicConfig: jest
      .fn()
      .mockReturnValue({ publicKey: 'pub_test', apiUrl: 'https://gw.test' }),
    ...overrides,
  }) as jest.Mocked<PaymentGatewayPort>;

/** Extracts the error type of a failed Result (or null on success). */
export const errorType = (result: {
  match: <R>(h: { ok: () => R; err: (e: { type: string }) => R }) => R;
}): string | null => result.match({ ok: () => null, err: (e) => e.type });
