import { buildProduct } from '../../products/products.spec-helpers.js';
import {
  buildTransaction,
  errorType,
  mockCustomerRepo,
  mockProductRepo,
  mockTransactionRepo,
} from '../transactions.spec-helpers.js';
import {
  CreateTransactionUseCase,
  type CreateTransactionInput,
} from './create-transaction.use-case.js';

const fees = { baseFeeInCents: 300000, deliveryFeeInCents: 1000000 };

const input = (
  overrides: Partial<CreateTransactionInput> = {},
): CreateTransactionInput => ({
  productId: buildProduct().id,
  quantity: 1,
  customer: {
    email: '  Pedro@Mail.com ',
    fullName: ' Pedro Perez ',
    phoneNumber: '+573001234567',
  },
  delivery: {
    addressLine1: ' Calle 10 # 43-12 ',
    city: 'Medellín',
    region: 'Antioquia',
  },
  ...overrides,
});

describe('CreateTransactionUseCase', () => {
  const setup = (
    repos: {
      products?: ReturnType<typeof mockProductRepo>;
      customers?: ReturnType<typeof mockCustomerRepo>;
      transactions?: ReturnType<typeof mockTransactionRepo>;
    } = {},
  ) => {
    const products = repos.products ?? mockProductRepo();
    const customers = repos.customers ?? mockCustomerRepo();
    const transactions = repos.transactions ?? mockTransactionRepo();
    return {
      products,
      customers,
      transactions,
      useCase: new CreateTransactionUseCase(
        products,
        customers,
        transactions,
        fees,
      ),
    };
  };

  it('creates a PENDING transaction with amounts, customer and delivery', async () => {
    const { useCase, customers, transactions } = setup();
    const result = await useCase.execute(input({ quantity: 2 }));

    expect(result.isOk()).toBe(true);
    expect(customers.upsertByEmail).toHaveBeenCalledWith({
      email: 'pedro@mail.com',
      fullName: 'Pedro Perez',
      phoneNumber: '+573001234567',
    });
    const created = transactions.create.mock.calls[0][0];
    expect(created.quantity).toBe(2);
    expect(created.amounts).toEqual({
      unitPriceInCents: 34990000,
      productAmountInCents: 69980000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 1000000,
      totalAmountInCents: 71280000,
    });
    expect(created.reference).toMatch(/^TS-/);
    expect(created.delivery).toEqual({
      recipientName: 'Pedro Perez',
      phoneNumber: '+573001234567',
      addressLine1: 'Calle 10 # 43-12',
      addressLine2: null,
      city: 'Medellín',
      region: 'Antioquia',
      postalCode: null,
      country: 'CO',
    });
  });

  it('keeps explicit recipient data for the delivery', async () => {
    const { useCase, transactions } = setup();
    await useCase.execute(
      input({
        delivery: {
          recipientName: 'Ana',
          phoneNumber: '3000000000',
          addressLine1: 'Cra 1',
          addressLine2: 'Apto 2',
          city: 'Cali',
          region: 'Valle',
          postalCode: '760001',
        },
      }),
    );
    expect(transactions.create.mock.calls[0][0].delivery).toMatchObject({
      recipientName: 'Ana',
      phoneNumber: '3000000000',
      addressLine2: 'Apto 2',
      postalCode: '760001',
    });
  });

  it.each([0, 6, 1.5])('rejects quantity %p', async (quantity) => {
    const { useCase, products } = setup();
    expect(errorType(await useCase.execute(input({ quantity })))).toBe(
      'VALIDATION',
    );
    expect(products.findById).not.toHaveBeenCalled();
  });

  it('fails with NOT_FOUND for unknown products', async () => {
    const products = mockProductRepo({
      findById: jest.fn().mockResolvedValue(null),
    });
    const { useCase, customers } = setup({ products });
    expect(errorType(await useCase.execute(input()))).toBe('NOT_FOUND');
    expect(customers.upsertByEmail).not.toHaveBeenCalled();
  });

  it('fails with CONFLICT when there is not enough stock', async () => {
    const products = mockProductRepo({
      findById: jest.fn().mockResolvedValue(buildProduct({ stock: 1 })),
    });
    const result = await setup({ products }).useCase.execute(
      input({ quantity: 2 }),
    );
    expect(result.match({ ok: () => '', err: (e) => e.message })).toMatch(
      /Only 1 unit/,
    );
  });

  it('reports sold out products', async () => {
    const products = mockProductRepo({
      findById: jest.fn().mockResolvedValue(buildProduct({ stock: 0 })),
    });
    const result = await setup({ products }).useCase.execute(input());
    expect(result.match({ ok: () => '', err: (e) => e.message })).toMatch(
      /sold out/,
    );
  });

  it.each([
    ['products', 'findById'],
    ['customers', 'upsertByEmail'],
    ['transactions', 'create'],
  ] as const)('maps %s.%s failures to UNEXPECTED', async (repo, method) => {
    const failing = {
      products: mockProductRepo(),
      customers: mockCustomerRepo(),
      transactions: mockTransactionRepo(),
    };
    (failing[repo] as unknown as Record<string, jest.Mock>)[method] = jest
      .fn()
      .mockRejectedValue(new Error('db'));
    expect(errorType(await setup(failing).useCase.execute(input()))).toBe(
      'UNEXPECTED',
    );
  });

  it('returns the created transaction', async () => {
    const created = buildTransaction({ reference: 'TS-x' });
    const transactions = mockTransactionRepo({
      create: jest.fn().mockResolvedValue(created),
    });
    const result = await setup({ transactions }).useCase.execute(input());
    expect(result.unwrapOr(buildTransaction())).toBe(created);
  });
});
