import { createHash } from 'node:crypto';
import type { ConfigService } from '@nestjs/config';
import type { CardPaymentRequest } from '../../domain/payment-gateway.port.js';
import {
  describeGatewayError,
  HttpPaymentGateway,
  toGatewayPayment,
} from './http-payment-gateway.js';

const env: Record<string, string> = {
  PAYMENT_API_URL: 'https://gw.test/v1/',
  PAYMENT_PUBLIC_KEY: 'pub_test',
  PAYMENT_PRIVATE_KEY: 'prv_test',
  PAYMENT_INTEGRITY_KEY: 'integrity_secret',
  PAYMENT_EVENTS_KEY: 'events_secret',
};
const config = { getOrThrow: (key: string) => env[key] } as ConfigService;
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

const gatewayTx = {
  id: 'gw-1',
  reference: 'TS-1',
  status: 'APPROVED',
  status_message: null,
  amount_in_cents: 36290000,
  payment_method_type: 'CARD',
  payment_method: { extra: { brand: 'VISA', last_four: '4242' } },
};

const respond = (body: unknown, status = 200) =>
  Promise.resolve({
    ok: status < 400,
    status,
    json: () => Promise.resolve(body),
  } as Response);

describe('HttpPaymentGateway', () => {
  let fetchMock: jest.Mock;
  const gateway = new HttpPaymentGateway(config);

  beforeEach(() => {
    fetchMock = jest.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  it('exposes only public configuration', () => {
    expect(gateway.publicConfig()).toEqual({
      publicKey: 'pub_test',
      apiUrl: 'https://gw.test/v1',
    });
  });

  it('fetches acceptance tokens from the merchant endpoint', async () => {
    fetchMock.mockReturnValue(
      respond({
        data: {
          presigned_acceptance: { acceptance_token: 'a1', permalink: 'p1' },
          presigned_personal_data_auth: {
            acceptance_token: 'a2',
            permalink: 'p2',
          },
        },
      }),
    );
    const result = await gateway.getAcceptanceTokens();
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://gw.test/v1/merchants/pub_test',
    );
    expect(result.unwrapOr(null as never)).toEqual({
      acceptanceToken: 'a1',
      endUserPolicyUrl: 'p1',
      personalDataAuthToken: 'a2',
      personalDataAuthUrl: 'p2',
    });
  });

  describe('createCardPayment', () => {
    const request: CardPaymentRequest = {
      reference: 'TS-1',
      amountInCents: 36290000,
      currency: 'COP',
      customerEmail: 'pedro@mail.com',
      cardToken: 'tok_1',
      installments: 2,
      acceptanceToken: 'a1',
      personalDataAuthToken: 'a2',
      customer: { fullName: 'Pedro Perez', phoneNumber: '+573001234567' },
      shipping: {
        addressLine1: 'Calle 10',
        addressLine2: 'Apto 1',
        city: 'Medellín',
        region: 'Antioquia',
        country: 'CO',
        postalCode: '050021',
        recipientName: 'Pedro Perez',
        phoneNumber: '+57 300 123 4567',
      },
    };

    it('signs the amount and authenticates with the private key', async () => {
      fetchMock.mockReturnValue(respond({ data: gatewayTx }, 201));
      const result = await gateway.createCardPayment(request);

      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      const body = JSON.parse(init.body as string) as Record<string, any>;
      expect(url).toBe('https://gw.test/v1/transactions');
      expect((init.headers as Record<string, string>).Authorization).toBe(
        'Bearer prv_test',
      );
      expect(body.signature).toBe(sha256('TS-136290000COPintegrity_secret'));
      expect(body.payment_method).toEqual({
        type: 'CARD',
        token: 'tok_1',
        installments: 2,
      });
      expect(body.accept_personal_auth).toBe('a2');
      expect(body.shipping_address).toMatchObject({
        address_line_2: 'Apto 1',
        postal_code: '050021',
        phone_number: '573001234567',
      });
      expect(result.unwrapOr(null as never)).toMatchObject({
        id: 'gw-1',
        status: 'APPROVED',
        cardBrand: 'VISA',
      });
    });

    it('omits optional shipping fields', async () => {
      fetchMock.mockReturnValue(respond({ data: gatewayTx }, 201));
      await gateway.createCardPayment({
        ...request,
        shipping: { ...request.shipping, addressLine2: null, postalCode: null },
      });
      const body = JSON.parse(
        (fetchMock.mock.calls[0][1] as RequestInit).body as string,
      ) as Record<string, any>;
      expect(body.shipping_address).not.toHaveProperty('address_line_2');
      expect(body.shipping_address).not.toHaveProperty('postal_code');
    });

    it('classifies 4xx as REJECTED with a readable message', async () => {
      fetchMock.mockReturnValue(
        respond(
          {
            error: {
              type: 'INPUT_VALIDATION_ERROR',
              messages: { payment_method: { messages: { token: ['bad'] } } },
            },
          },
          422,
        ),
      );
      const result = await gateway.createCardPayment(request);
      expect(result.match({ ok: () => null, err: (e) => e })).toEqual({
        kind: 'REJECTED',
        message:
          'INPUT_VALIDATION_ERROR - payment_method: messages: token: bad',
      });
    });

    it.each([500, 429])('classifies %p as UNAVAILABLE', async (status) => {
      fetchMock.mockReturnValue(respond(null, status));
      const result = await gateway.createCardPayment(request);
      expect(result.match({ ok: () => null, err: (e) => e.kind })).toBe(
        'UNAVAILABLE',
      );
    });

    it('classifies network failures as UNAVAILABLE', async () => {
      fetchMock.mockRejectedValue(new Error('ECONNRESET'));
      const result = await gateway.createCardPayment(request);
      expect(result.match({ ok: () => null, err: (e) => e.kind })).toBe(
        'UNAVAILABLE',
      );
    });

    it('survives non-JSON error bodies', async () => {
      fetchMock.mockResolvedValue({
        ok: false,
        status: 400,
        json: () => Promise.reject(new SyntaxError('html')),
      });
      const result = await gateway.createCardPayment(request);
      expect(result.match({ ok: () => '', err: (e) => e.message })).toBe(
        'HTTP 400',
      );
    });
  });

  it('reads a payment by id', async () => {
    fetchMock.mockReturnValue(respond({ data: gatewayTx }));
    const result = await gateway.getPayment('gw/1');
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://gw.test/v1/transactions/gw%2F1',
    );
    expect(result.isOk()).toBe(true);
  });

  describe('parseEvent', () => {
    const signedEvent = (overrides: Record<string, unknown> = {}) => {
      const timestamp = 1797438652;
      const checksum = sha256(
        `gw-1APPROVED36290000${timestamp}events_secret`,
      ).toUpperCase();
      return {
        event: 'transaction.updated',
        data: { transaction: gatewayTx },
        signature: {
          properties: [
            'transaction.id',
            'transaction.status',
            'transaction.amount_in_cents',
          ],
          checksum,
        },
        timestamp,
        ...overrides,
      };
    };

    it('accepts events with a valid checksum', () => {
      const result = gateway.parseEvent(signedEvent());
      expect(result.unwrapOr(null as never)).toMatchObject({
        reference: 'TS-1',
        status: 'APPROVED',
      });
    });

    it('rejects tampered events', () => {
      const tampered = signedEvent({
        data: { transaction: { ...gatewayTx, amount_in_cents: 1 } },
      });
      expect(
        gateway
          .parseEvent(tampered)
          .match({ ok: () => '', err: (e) => e.message }),
      ).toBe('Invalid event signature');
    });

    it('ignores properties that are not primitives', () => {
      const event = signedEvent({
        signature: {
          properties: ['transaction.payment_method'],
          checksum: 'x',
        },
      });
      expect(gateway.parseEvent(event).isErr()).toBe(true);
    });

    it.each([
      [null, 'Malformed payment event'],
      [{ event: 'transaction.updated' }, 'Malformed payment event'],
    ])('rejects malformed payloads', (payload, message) => {
      expect(
        gateway
          .parseEvent(payload)
          .match({ ok: () => '', err: (e) => e.message }),
      ).toBe(message);
    });

    it('rejects unsupported event types', () => {
      expect(
        gateway
          .parseEvent(signedEvent({ event: 'nequi_token.updated' }))
          .match({ ok: () => '', err: (e) => e.message }),
      ).toMatch(/Unsupported event/);
    });
  });

  describe('mappers', () => {
    it('treats unknown statuses as PENDING and tolerates missing card data', () => {
      expect(
        toGatewayPayment({
          id: '1',
          reference: 'r',
          status: 'SOMETHING_NEW',
          status_message: null,
          amount_in_cents: 1,
        }),
      ).toMatchObject({
        status: 'PENDING',
        paymentMethodType: null,
        cardBrand: null,
        cardLastFour: null,
      });
    });

    it('describes gateway errors', () => {
      expect(describeGatewayError(null, 503)).toBe('HTTP 503');
      expect(
        describeGatewayError(
          { error: { type: 'NOT_FOUND_ERROR', reason: 'missing' } },
          404,
        ),
      ).toBe('NOT_FOUND_ERROR - missing');
      expect(
        describeGatewayError(
          { error: { type: 'X', messages: { a: [1 as unknown as string] } } },
          400,
        ),
      ).toBe('X - a: ');
    });
  });
});
