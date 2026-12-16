import { buildConfig, jsonResponse } from '../../../../test/test-utils';
import { checkoutApi } from './checkout.api';
import { CardTokenizationError, tokenizeCard } from './gateway.api';

const card = { number: '4242 4242 4242 4242', holder: ' PEDRO PEREZ ', expiry: '12/29', cvc: '123' };
const gateway = buildConfig().paymentGateway;

const mockFetch = (impl: jest.Mock) => {
  globalThis.fetch = impl as unknown as typeof fetch;
  return impl;
};

describe('tokenizeCard', () => {
  it('sends the card to the gateway with the public key and returns the token', async () => {
    const fetchMock = mockFetch(
      jest.fn().mockResolvedValue(
        jsonResponse({ data: { id: 'tok_abc', brand: 'VISA', last_four: '4242' } }, { status: 201 }),
      ),
    );

    await expect(tokenizeCard(card, gateway)).resolves.toEqual({
      token: 'tok_abc',
      brand: 'VISA',
      lastFour: '4242',
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://gateway.test/v1/tokens/cards');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer pub_test_x');
    expect(JSON.parse(init.body as string)).toEqual({
      number: '4242424242424242',
      cvc: '123',
      exp_month: '12',
      exp_year: '29',
      card_holder: 'PEDRO PEREZ',
    });
  });

  it('reports a rejected card', async () => {
    mockFetch(
      jest.fn().mockResolvedValue(
        jsonResponse({ error: { messages: { number: ['invalid'] } } }, { status: 422 }),
      ),
    );
    await expect(tokenizeCard(card, gateway)).rejects.toThrow(/not accepted/);
  });

  it('reports an unreadable success body as a rejection', async () => {
    mockFetch(
      jest.fn().mockResolvedValue({ ok: true, status: 201, json: () => Promise.reject(new Error()) }),
    );
    await expect(tokenizeCard(card, gateway)).rejects.toBeInstanceOf(CardTokenizationError);
  });

  it('reports network failures', async () => {
    mockFetch(jest.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(tokenizeCard(card, gateway)).rejects.toThrow(/reach the payment provider/);
  });
});

describe('checkoutApi', () => {
  it('calls the expected endpoints', async () => {
    const fetchMock = mockFetch(jest.fn().mockImplementation(() => Promise.resolve(jsonResponse({}))));

    await checkoutApi.getConfig();
    await checkoutApi.createTransaction({
      productId: 'p-1',
      quantity: 1,
      customer: { fullName: 'A B', email: 'a@b.co', phoneNumber: '+573001234567' },
      delivery: { addressLine1: 'Calle 1', city: 'Cali', region: 'Valle del Cauca' },
    });
    await checkoutApi.pay('tx/1', {
      cardToken: 'tok_x',
      installments: 1,
      acceptTerms: true,
      acceptPersonalDataAuth: true,
    });
    await checkoutApi.getTransaction('tx/1');

    const calls = fetchMock.mock.calls as [string, RequestInit][];
    expect(calls.map(([url, init]) => `${init.method ?? 'GET'} ${url}`)).toEqual([
      'GET http://api.test/api/v1/checkout/config',
      'POST http://api.test/api/v1/transactions',
      'POST http://api.test/api/v1/transactions/tx%2F1/payments',
      'GET http://api.test/api/v1/transactions/tx%2F1',
    ]);
    // GETs carry no Content-Type, so the browser does not need a CORS preflight.
    expect(calls[0][1].headers).toBeUndefined();
    expect(calls[1][1].headers).toEqual({ 'Content-Type': 'application/json' });
  });
});
