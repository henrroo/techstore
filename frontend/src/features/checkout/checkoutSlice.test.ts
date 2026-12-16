import {
  buildConfig,
  buildExtra,
  buildPayment,
  buildTransaction,
} from '../../../test/test-utils';
import { loadPersistedState, makeStore, persistStore, type RootState } from '../../app/store';
import type { ThunkExtra } from '../../app/thunk-extra';
import { ApiError } from '../../shared/api/http-client';
import { saveState } from '../../shared/storage/persistence';
import {
  backToDetails,
  CARD_EXPIRED_MESSAGE,
  checkoutClosed,
  checkoutFinished,
  checkoutStarted,
  fetchCheckoutConfig,
  initialCheckoutState,
  payOrder,
  resumePayment,
  submitDetails,
  termsToggled,
  type CheckoutState,
} from './checkoutSlice';

const details = {
  card: { number: '4242 4242 4242 4242', holder: ' PEDRO PEREZ ', expiry: '12/29', cvc: '123' },
  installments: 3,
  quantity: 2,
  customer: { fullName: ' Pedro Perez ', email: ' pedro@example.com ', phoneNumber: '300 123 4567' },
  delivery: {
    addressLine1: ' Calle 10 # 43-12 ',
    addressLine2: ' Apto 301 ',
    city: ' Medellín ',
    region: 'Antioquia',
    postalCode: '050021',
  },
};

const summaryState = (overrides: Partial<CheckoutState> = {}): Partial<RootState> => ({
  checkout: {
    ...initialCheckoutState,
    step: 'SUMMARY',
    productId: 'p-1',
    quantity: 2,
    customer: details.customer,
    delivery: details.delivery,
    card: { token: 'tok_test_1', gatewayKey: 'pub_test_x', brand: 'VISA', lastFour: '4242', holder: 'PEDRO PEREZ', installments: 3 },
    acceptTerms: true,
    acceptPersonalData: true,
    config: buildConfig(),
    ...overrides,
  },
});

const setup = (preloaded?: Partial<RootState>, overrides: Partial<ThunkExtra> = {}) => {
  const extra = buildExtra(overrides);
  const store = makeStore(preloaded, extra);
  return { store, extra, checkout: () => store.getState().checkout };
};

describe('checkout reducers', () => {
  it('starts, toggles terms, goes back and closes', () => {
    const { store, checkout } = setup();
    store.dispatch(checkoutStarted('p-9'));
    expect(checkout()).toMatchObject({ step: 'DETAILS', productId: 'p-9', quantity: 1 });

    store.dispatch(termsToggled({ field: 'acceptTerms', value: true }));
    expect(checkout().acceptTerms).toBe(true);

    store.dispatch(checkoutClosed());
    expect(checkout().step).toBe('PRODUCT');
  });

  it('drops the card when going back, keeping a transaction that was already paid', () => {
    const paid = buildTransaction({ payment: buildPayment() });
    const { store, checkout } = setup(summaryState({ transaction: paid }));
    store.dispatch(backToDetails());
    expect(checkout()).toMatchObject({ step: 'DETAILS', card: null, transaction: paid });

    const unpaid = setup(summaryState({ transaction: buildTransaction() }));
    unpaid.store.dispatch(backToDetails());
    expect(unpaid.checkout().transaction).toBeNull();
  });

  it('finishes keeping contact data but no payment data', () => {
    const { store, checkout } = setup(summaryState({ transaction: buildTransaction() }));
    store.dispatch(checkoutFinished());
    expect(checkout()).toMatchObject({
      step: 'PRODUCT',
      productId: null,
      card: null,
      transaction: null,
      acceptTerms: false,
      customer: details.customer,
    });
  });
});

describe('fetchCheckoutConfig', () => {
  it('stores the config', async () => {
    const { store, checkout } = setup();
    await store.dispatch(fetchCheckoutConfig());
    expect(checkout().config).toEqual(buildConfig());
  });

  it('reports a failure', async () => {
    const { store, checkout } = setup(undefined, {
      checkoutApi: { ...buildExtra().checkoutApi, getConfig: jest.fn().mockRejectedValue(new Error('x')) },
    });
    await store.dispatch(fetchCheckoutConfig());
    expect(checkout().error).toMatch(/unavailable/);
  });
});

describe('submitDetails', () => {
  it('tokenizes the card (loading the config first) and keeps only the token', async () => {
    const { store, extra, checkout } = setup({
      checkout: { ...initialCheckoutState, step: 'DETAILS', productId: 'p-1' },
    });
    const pending = store.dispatch(submitDetails(details));
    expect(checkout().activity).toBe('tokenizing');
    await pending;

    expect(extra.checkoutApi.getConfig).toHaveBeenCalled();
    expect(extra.tokenizeCard).toHaveBeenCalledWith(details.card, buildConfig().paymentGateway);
    expect(checkout()).toMatchObject({
      step: 'SUMMARY',
      activity: 'idle',
      quantity: 2,
      card: { token: 'tok_test_123456789', gatewayKey: 'pub_test_x', brand: 'VISA', lastFour: '4242', holder: 'PEDRO PEREZ', installments: 3 },
    });
    expect(JSON.stringify(checkout())).not.toContain('4242 4242 4242 4242');
    expect(JSON.stringify(checkout())).not.toContain('"cvc"');
  });

  it('refreshes the gateway config before tokenizing and shows tokenization errors', async () => {
    const { store, extra, checkout } = setup(summaryState({ step: 'DETAILS' }), {
      tokenizeCard: jest.fn().mockRejectedValue(new Error('The card was not accepted')),
    });
    await store.dispatch(submitDetails(details));
    expect(extra.checkoutApi.getConfig).toHaveBeenCalledTimes(1);
    expect(checkout()).toMatchObject({ step: 'DETAILS', activity: 'idle', error: 'The card was not accepted' });
  });

  it('uses a generic message for unknown failures', async () => {
    const { store, checkout } = setup(summaryState({ step: 'DETAILS' }), {
      tokenizeCard: jest.fn().mockRejectedValue('boom'),
    });
    await store.dispatch(submitDetails(details));
    expect(checkout().error).toBe('Could not validate the card');
  });
});

describe('payOrder', () => {
  it('asks for the card again when the gateway keys changed since it was tokenized', async () => {
    const { store, extra, checkout } = setup(summaryState(), {
      checkoutApi: {
        ...buildExtra().checkoutApi,
        getConfig: jest.fn().mockResolvedValue(
          buildConfig({ paymentGateway: { publicKey: 'pub_test_new', apiUrl: 'https://gateway.test/v1' } }),
        ),
      },
    });
    await store.dispatch(payOrder());

    expect(extra.checkoutApi.createTransaction).not.toHaveBeenCalled();
    expect(extra.checkoutApi.pay).not.toHaveBeenCalled();
    expect(checkout()).toMatchObject({
      step: 'DETAILS',
      card: null,
      activity: 'idle',
      error: CARD_EXPIRED_MESSAGE,
    });
  });

  it('does not recheck the keys when only following up a paid transaction', async () => {
    const paid = buildTransaction({ payment: buildPayment() });
    const { store, extra } = setup(summaryState({ transaction: paid }));
    await store.dispatch(payOrder());
    expect(extra.checkoutApi.getConfig).not.toHaveBeenCalled();
    expect(extra.checkoutApi.pay).not.toHaveBeenCalled();
  });

  it('creates the transaction, pays it and polls until final', async () => {
    const getTransaction = jest
      .fn()
      .mockResolvedValueOnce(buildTransaction({ payment: buildPayment() }))
      .mockResolvedValueOnce(buildTransaction({ status: 'APPROVED', payment: buildPayment() }));
    const { store, extra, checkout } = setup(summaryState(), {
      checkoutApi: { ...buildExtra().checkoutApi, getTransaction },
    });

    const pending = store.dispatch(payOrder());
    expect(checkout().activity).toBe('paying');
    await pending;

    expect(extra.checkoutApi.createTransaction).toHaveBeenCalledWith({
      productId: 'p-1',
      quantity: 2,
      customer: { fullName: 'Pedro Perez', email: 'pedro@example.com', phoneNumber: '+573001234567' },
      delivery: {
        addressLine1: 'Calle 10 # 43-12',
        addressLine2: 'Apto 301',
        city: 'Medellín',
        region: 'Antioquia',
        postalCode: '050021',
      },
    });
    expect(extra.checkoutApi.pay).toHaveBeenCalledWith('tx-1', {
      cardToken: 'tok_test_1',
      installments: 3,
      acceptTerms: true,
      acceptPersonalDataAuth: true,
    });
    expect(getTransaction).toHaveBeenCalledTimes(2);
    expect(extra.sleep).toHaveBeenCalledTimes(1);
    expect(checkout()).toMatchObject({ step: 'RESULT', activity: 'idle', transaction: { status: 'APPROVED' } });
  });

  it('omits empty optional address fields', async () => {
    const { store, extra } = setup(
      summaryState({ delivery: { ...details.delivery, addressLine2: '  ', postalCode: '' } }),
    );
    await store.dispatch(payOrder());
    const body = (extra.checkoutApi.createTransaction as jest.Mock).mock.calls[0][0];
    expect(body.delivery).not.toHaveProperty('addressLine2');
    expect(body.delivery).not.toHaveProperty('postalCode');
  });

  it('reuses an existing unpaid transaction instead of creating another one', async () => {
    const { store, extra } = setup(summaryState({ transaction: buildTransaction() }));
    await store.dispatch(payOrder());
    expect(extra.checkoutApi.createTransaction).not.toHaveBeenCalled();
    expect(extra.checkoutApi.pay).toHaveBeenCalled();
  });

  it('only follows up a transaction that was already paid', async () => {
    const { store, extra, checkout } = setup(
      summaryState({ transaction: buildTransaction({ payment: buildPayment() }) }),
    );
    await store.dispatch(payOrder());
    expect(extra.checkoutApi.pay).not.toHaveBeenCalled();
    expect(checkout().step).toBe('RESULT');
  });

  it('treats a 409 on pay as "already paid" and keeps polling', async () => {
    const { store, checkout } = setup(summaryState(), {
      checkoutApi: {
        ...buildExtra().checkoutApi,
        pay: jest.fn().mockRejectedValue(new ApiError(409, 'already paid')),
      },
    });
    await store.dispatch(payOrder());
    expect(checkout()).toMatchObject({ step: 'RESULT', transaction: { status: 'APPROVED' } });
  });

  it('stops polling after the maximum attempts, leaving the result as pending', async () => {
    const getTransaction = jest.fn().mockResolvedValue(buildTransaction({ payment: buildPayment() }));
    const { store, checkout } = setup(summaryState(), {
      checkoutApi: { ...buildExtra().checkoutApi, getTransaction },
    });
    await store.dispatch(payOrder());
    expect(getTransaction).toHaveBeenCalledTimes(3);
    expect(checkout()).toMatchObject({ step: 'RESULT', transaction: { status: 'PENDING' } });
  });

  it('keeps the created transaction when payment fails, and shows the error', async () => {
    const { store, checkout } = setup(summaryState(), {
      checkoutApi: {
        ...buildExtra().checkoutApi,
        pay: jest.fn().mockRejectedValue(new ApiError(502, 'Payment provider unavailable')),
      },
    });
    await store.dispatch(payOrder());
    expect(checkout()).toMatchObject({
      step: 'SUMMARY',
      activity: 'idle',
      error: 'Payment provider unavailable',
      transaction: { id: 'tx-1' },
    });
  });

  it('uses a generic message for unknown failures', async () => {
    const { store, checkout } = setup(summaryState(), {
      checkoutApi: { ...buildExtra().checkoutApi, createTransaction: jest.fn().mockRejectedValue({}) },
    });
    await store.dispatch(payOrder());
    expect(checkout().error).toBe('The payment could not be processed');
  });

  it('refuses to pay without a card', async () => {
    const { store, extra, checkout } = setup(summaryState({ card: null }));
    await store.dispatch(payOrder());
    expect(extra.checkoutApi.createTransaction).not.toHaveBeenCalled();
    expect(checkout().error).toBe('Checkout data is incomplete');
  });
});

describe('resumePayment', () => {
  it('polls a transaction that was in flight', async () => {
    const { store, checkout } = setup(
      summaryState({ transaction: buildTransaction({ payment: buildPayment() }) }),
    );
    const pending = store.dispatch(resumePayment());
    expect(checkout().activity).toBe('polling');
    await pending;
    expect(checkout()).toMatchObject({ step: 'RESULT', activity: 'idle', transaction: { status: 'APPROVED' } });
  });

  it('does nothing without a transaction', async () => {
    const { store, checkout } = setup(summaryState());
    await store.dispatch(resumePayment());
    expect(checkout()).toMatchObject({ step: 'SUMMARY', error: 'Nothing to resume' });
  });

  it('reports polling failures', async () => {
    const { store, checkout } = setup(summaryState({ transaction: buildTransaction() }), {
      checkoutApi: {
        ...buildExtra().checkoutApi,
        getTransaction: jest.fn().mockRejectedValue(new ApiError(0, 'Network error')),
      },
    });
    await store.dispatch(resumePayment());
    expect(checkout().error).toBe('Network error');

    const generic = setup(summaryState({ transaction: buildTransaction() }), {
      checkoutApi: { ...buildExtra().checkoutApi, getTransaction: jest.fn().mockRejectedValue(null) },
    });
    await generic.store.dispatch(resumePayment());
    expect(generic.checkout().error).toBe('Could not check the payment status');
  });
});

describe('persistence', () => {
  it('saves the checkout progress without transient fields, and restores it', () => {
    const { store } = setup(summaryState({ error: 'x', activity: 'paying' }));
    const unsubscribe = persistStore(store);
    store.dispatch(termsToggled({ field: 'acceptTerms', value: false }));
    store.dispatch({ type: 'unrelated/action' }); // no checkout change: nothing new to save
    unsubscribe();

    const raw = window.localStorage.getItem('techstore:state') ?? '';
    expect(raw).not.toMatch(/"config"|"activity"|"error"/);

    const restored = loadPersistedState();
    expect(restored?.checkout).toMatchObject({
      step: 'SUMMARY',
      productId: 'p-1',
      acceptTerms: false,
      card: { token: 'tok_test_1' },
      config: null,
      activity: 'idle',
      error: null,
    });
  });

  it('returns nothing when there is no saved checkout', () => {
    expect(loadPersistedState()).toBeUndefined();
    saveState({ other: true });
    expect(loadPersistedState()).toBeUndefined();
  });
});
