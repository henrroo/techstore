import { err, ok } from '../../../shared/domain/result.js';
import {
  buildGatewayPayment,
  buildTransaction,
  errorType,
  mockCustomerRepo,
  mockDeliveryRepo,
  mockGateway,
  mockTransactionRepo,
  TX_ID,
} from '../transactions.spec-helpers.js';
import { GetCheckoutConfigUseCase } from './get-checkout-config.use-case.js';
import { GetTransactionUseCase } from './get-transaction.use-case.js';
import { HandlePaymentEventUseCase } from './handle-payment-event.use-case.js';
import { PayTransactionUseCase } from './pay-transaction.use-case.js';
import { PaymentResultService } from './payment-result.service.js';

const unavailable = err({ kind: 'UNAVAILABLE' as const, message: 'timeout' });

describe('PaymentResultService', () => {
  it('attaches a still-pending payment once', async () => {
    const repo = mockTransactionRepo();
    const service = new PaymentResultService(repo);
    const result = await service.apply(
      buildTransaction(),
      buildGatewayPayment(),
    );
    expect(result.isOk()).toBe(true);
    expect(repo.attachPayment).toHaveBeenCalledWith(TX_ID, {
      gatewayTransactionId: 'gw-1',
      paymentMethodType: 'CARD',
      cardBrand: 'VISA',
      cardLastFour: '4242',
    });

    await service.apply(
      buildTransaction({ gatewayTransactionId: 'gw-1' }),
      buildGatewayPayment(),
    );
    expect(repo.attachPayment).toHaveBeenCalledTimes(1);
  });

  it('finalizes final payments and returns the reloaded transaction', async () => {
    const approved = buildTransaction({ status: 'APPROVED' });
    const repo = mockTransactionRepo({
      findById: jest.fn().mockResolvedValue(approved),
    });
    const result = await new PaymentResultService(repo).apply(
      buildTransaction(),
      buildGatewayPayment({ status: 'APPROVED' }),
    );
    expect(repo.finalize).toHaveBeenCalledWith(
      expect.objectContaining({ transactionId: TX_ID, status: 'APPROVED' }),
    );
    expect(result.unwrapOr(buildTransaction())).toBe(approved);
  });

  it('refuses payments whose amount does not match', async () => {
    const repo = mockTransactionRepo();
    const result = await new PaymentResultService(repo).apply(
      buildTransaction(),
      buildGatewayPayment({ status: 'APPROVED', amountInCents: 1 }),
    );
    expect(errorType(result)).toBe('VALIDATION');
    expect(repo.finalize).not.toHaveBeenCalled();
  });

  it('rejects as ERROR without payment details', async () => {
    const repo = mockTransactionRepo();
    await new PaymentResultService(repo).reject(buildTransaction(), 'bad');
    expect(repo.finalize).toHaveBeenCalledWith({
      transactionId: TX_ID,
      status: 'ERROR',
      statusMessage: 'bad',
      payment: null,
    });
  });

  it('maps persistence failures to UNEXPECTED', async () => {
    const repo = mockTransactionRepo({
      finalize: jest.fn().mockRejectedValue(new Error('db')),
      attachPayment: jest.fn().mockRejectedValue(new Error('db')),
    });
    const service = new PaymentResultService(repo);
    expect(
      errorType(
        await service.apply(
          buildTransaction(),
          buildGatewayPayment({ status: 'DECLINED' }),
        ),
      ),
    ).toBe('UNEXPECTED');
    expect(
      errorType(await service.apply(buildTransaction(), buildGatewayPayment())),
    ).toBe('UNEXPECTED');
  });
});

describe('PayTransactionUseCase', () => {
  const setup = (
    overrides: {
      transactions?: ReturnType<typeof mockTransactionRepo>;
      customers?: ReturnType<typeof mockCustomerRepo>;
      deliveries?: ReturnType<typeof mockDeliveryRepo>;
      gateway?: ReturnType<typeof mockGateway>;
    } = {},
  ) => {
    const transactions = overrides.transactions ?? mockTransactionRepo();
    const gateway = overrides.gateway ?? mockGateway();
    const useCase = new PayTransactionUseCase(
      transactions,
      overrides.customers ?? mockCustomerRepo(),
      overrides.deliveries ?? mockDeliveryRepo(),
      gateway,
      new PaymentResultService(transactions),
    );
    return { useCase, transactions, gateway };
  };
  const input = { cardToken: 'tok_test_123456789', installments: 3 };

  it('charges the card with fresh acceptance tokens and records the payment', async () => {
    const { useCase, gateway, transactions } = setup();
    const result = await useCase.execute(TX_ID, input);

    expect(result.isOk()).toBe(true);
    expect(gateway.createCardPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        reference: 'TS-20261216-abcdef123456',
        amountInCents: 36290000,
        customerEmail: 'pedro@mail.com',
        cardToken: 'tok_test_123456789',
        installments: 3,
        acceptanceToken: 'acc',
        personalDataAuthToken: 'pda',
        shipping: expect.objectContaining({ city: 'Medellín', country: 'CO' }),
      }),
    );
    expect(transactions.attachPayment).toHaveBeenCalled();
  });

  it('finalizes immediately when the gateway answers with a final status', async () => {
    const gateway = mockGateway({
      createCardPayment: jest
        .fn()
        .mockResolvedValue(ok(buildGatewayPayment({ status: 'APPROVED' }))),
    });
    const { useCase, transactions } = setup({ gateway });
    await useCase.execute(TX_ID, input);
    expect(transactions.finalize).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'APPROVED' }),
    );
  });

  it('closes the transaction as ERROR when the gateway rejects the payment', async () => {
    const gateway = mockGateway({
      createCardPayment: jest
        .fn()
        .mockResolvedValue(err({ kind: 'REJECTED', message: 'bad token' })),
    });
    const { useCase, transactions } = setup({ gateway });
    expect((await useCase.execute(TX_ID, input)).isOk()).toBe(true);
    expect(transactions.finalize).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'ERROR', statusMessage: 'bad token' }),
    );
  });

  it('keeps the transaction PENDING and reports PAYMENT_GATEWAY when unavailable', async () => {
    const gateway = mockGateway({
      createCardPayment: jest.fn().mockResolvedValue(unavailable),
    });
    const { useCase, transactions } = setup({ gateway });
    expect(errorType(await useCase.execute(TX_ID, input))).toBe(
      'PAYMENT_GATEWAY',
    );
    expect(transactions.finalize).not.toHaveBeenCalled();
  });

  it('reports PAYMENT_GATEWAY when acceptance tokens cannot be fetched', async () => {
    const gateway = mockGateway({
      getAcceptanceTokens: jest.fn().mockResolvedValue(unavailable),
    });
    const { useCase } = setup({ gateway });
    expect(errorType(await useCase.execute(TX_ID, input))).toBe(
      'PAYMENT_GATEWAY',
    );
    expect(gateway.createCardPayment).not.toHaveBeenCalled();
  });

  it.each([
    [buildTransaction({ status: 'APPROVED' }), /already APPROVED/],
    [buildTransaction({ gatewayTransactionId: 'gw-1' }), /payment in progress/],
  ])('refuses to pay twice (%#)', async (transaction, message) => {
    const transactions = mockTransactionRepo({
      findById: jest.fn().mockResolvedValue(transaction),
    });
    const { useCase, gateway } = setup({ transactions });
    const result = await useCase.execute(TX_ID, input);
    expect(result.match({ ok: () => '', err: (e) => e.message })).toMatch(
      message,
    );
    expect(gateway.createCardPayment).not.toHaveBeenCalled();
  });

  it('fails with NOT_FOUND for unknown transactions', async () => {
    const transactions = mockTransactionRepo({
      findById: jest.fn().mockResolvedValue(null),
    });
    expect(
      errorType(await setup({ transactions }).useCase.execute(TX_ID, input)),
    ).toBe('NOT_FOUND');
  });

  it('fails when customer or delivery data is missing', async () => {
    const deliveries = mockDeliveryRepo({
      findByTransactionId: jest.fn().mockResolvedValue(null),
    });
    expect(
      errorType(await setup({ deliveries }).useCase.execute(TX_ID, input)),
    ).toBe('UNEXPECTED');

    const customers = mockCustomerRepo({
      findById: jest.fn().mockRejectedValue(new Error('db')),
    });
    expect(
      errorType(await setup({ customers }).useCase.execute(TX_ID, input)),
    ).toBe('UNEXPECTED');
  });
});

describe('GetTransactionUseCase', () => {
  const setup = (
    transaction = buildTransaction({ gatewayTransactionId: 'gw-1' }),
    gateway = mockGateway(),
    deliveries = mockDeliveryRepo(),
  ) => {
    const transactions = mockTransactionRepo({
      findById: jest.fn().mockResolvedValue(transaction),
    });
    return {
      transactions,
      gateway,
      useCase: new GetTransactionUseCase(
        transactions,
        deliveries,
        gateway,
        new PaymentResultService(transactions),
      ),
    };
  };

  it('syncs PENDING transactions with the gateway', async () => {
    const gateway = mockGateway({
      getPayment: jest
        .fn()
        .mockResolvedValue(ok(buildGatewayPayment({ status: 'DECLINED' }))),
    });
    const { useCase, transactions } = setup(undefined, gateway);
    const result = await useCase.execute(TX_ID);
    expect(gateway.getPayment).toHaveBeenCalledWith('gw-1');
    expect(transactions.finalize).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'DECLINED' }),
    );
    expect(result.unwrapOr(null as never).delivery?.id).toBe('d-1');
  });

  it('does not call the gateway for final or unpaid transactions', async () => {
    for (const t of [
      buildTransaction({ status: 'APPROVED', gatewayTransactionId: 'gw-1' }),
      buildTransaction(),
    ]) {
      const { useCase, gateway } = setup(t);
      expect((await useCase.execute(TX_ID)).isOk()).toBe(true);
      expect(gateway.getPayment).not.toHaveBeenCalled();
    }
  });

  it('returns the last known state when the gateway is down', async () => {
    const gateway = mockGateway({
      getPayment: jest.fn().mockResolvedValue(unavailable),
    });
    const result = await setup(undefined, gateway).useCase.execute(TX_ID);
    expect(result.unwrapOr(null as never).transaction.status).toBe('PENDING');
  });

  it('maps delivery lookup failures to UNEXPECTED', async () => {
    const deliveries = mockDeliveryRepo({
      findByTransactionId: jest.fn().mockRejectedValue(new Error('db')),
    });
    const { useCase } = setup(buildTransaction(), undefined, deliveries);
    expect(errorType(await useCase.execute(TX_ID))).toBe('UNEXPECTED');
  });
});

describe('HandlePaymentEventUseCase', () => {
  const setup = (
    gateway = mockGateway({
      parseEvent: jest
        .fn()
        .mockReturnValue(ok(buildGatewayPayment({ status: 'APPROVED' }))),
    }),
    transactions = mockTransactionRepo(),
  ) => ({
    transactions,
    useCase: new HandlePaymentEventUseCase(
      transactions,
      gateway,
      new PaymentResultService(transactions),
    ),
  });

  it('finalizes the referenced transaction', async () => {
    const { useCase, transactions } = setup();
    expect((await useCase.execute({})).isOk()).toBe(true);
    expect(transactions.findByReference).toHaveBeenCalledWith(
      'TS-20261216-abcdef123456',
    );
    expect(transactions.finalize).toHaveBeenCalled();
  });

  it('rejects events with an invalid signature', async () => {
    const gateway = mockGateway({
      parseEvent: jest
        .fn()
        .mockReturnValue(err({ kind: 'REJECTED', message: 'bad sig' })),
    });
    expect(errorType(await setup(gateway).useCase.execute({}))).toBe(
      'VALIDATION',
    );
  });

  it('answers NOT_FOUND for unknown references', async () => {
    const transactions = mockTransactionRepo({
      findByReference: jest.fn().mockResolvedValue(null),
    });
    expect(
      errorType(await setup(undefined, transactions).useCase.execute({})),
    ).toBe('NOT_FOUND');
  });

  it('maps lookup failures to UNEXPECTED', async () => {
    const transactions = mockTransactionRepo({
      findByReference: jest.fn().mockRejectedValue(new Error('db')),
    });
    expect(
      errorType(await setup(undefined, transactions).useCase.execute({})),
    ).toBe('UNEXPECTED');
  });
});

describe('GetCheckoutConfigUseCase', () => {
  const fees = { baseFeeInCents: 300000, deliveryFeeInCents: 1000000 };

  it('exposes fees, terms and the tokenization key', async () => {
    const result = await new GetCheckoutConfigUseCase(
      mockGateway(),
      fees,
    ).execute();
    expect(result.unwrapOr(null as never)).toEqual({
      currency: 'COP',
      ...fees,
      terms: {
        endUserPolicyUrl: 'https://terms',
        personalDataAuthUrl: 'https://privacy',
      },
      paymentGateway: { publicKey: 'pub_test', apiUrl: 'https://gw.test' },
    });
  });

  it('fails with PAYMENT_GATEWAY when the gateway is down', async () => {
    const gateway = mockGateway({
      getAcceptanceTokens: jest.fn().mockResolvedValue(unavailable),
    });
    expect(
      errorType(await new GetCheckoutConfigUseCase(gateway, fees).execute()),
    ).toBe('PAYMENT_GATEWAY');
  });
});
