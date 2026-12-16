import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { ok } from '../src/shared/domain/result.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import {
  PAYMENT_GATEWAY,
  type CardPaymentRequest,
  type GatewayPayment,
  type PaymentGatewayPort,
} from '../src/modules/transactions/domain/payment-gateway.port.js';

/**
 * Boots the real app against PostgreSQL (`docker compose up -d`, database
 * `techstore_test` set in e2e.env.js), replacing only the payment gateway with a
 * fake whose outcome depends on the card token.
 */

class FakeGateway implements PaymentGatewayPort {
  private readonly payments = new Map<string, GatewayPayment>();

  getAcceptanceTokens() {
    return Promise.resolve(
      ok({
        acceptanceToken: 'acc',
        personalDataAuthToken: 'pda',
        endUserPolicyUrl: 'https://terms.test',
        personalDataAuthUrl: 'https://privacy.test',
      }),
    );
  }

  createCardPayment(req: CardPaymentRequest) {
    const payment: GatewayPayment = {
      id: `gw-${req.reference}`,
      reference: req.reference,
      status: 'PENDING',
      statusMessage: null,
      amountInCents: req.amountInCents,
      paymentMethodType: 'CARD',
      cardBrand: 'VISA',
      cardLastFour: req.cardToken.includes('declined') ? '1111' : '4242',
    };
    this.payments.set(payment.id, payment);
    return Promise.resolve(ok(payment));
  }

  getPayment(id: string) {
    const payment = this.payments.get(id)!;
    const approved = payment.cardLastFour === '4242';
    return Promise.resolve(
      ok({
        ...payment,
        status: approved ? ('APPROVED' as const) : ('DECLINED' as const),
        statusMessage: approved ? null : 'Declined (fake)',
      }),
    );
  }

  parseEvent() {
    return ok(this.payments.values().next().value as GatewayPayment);
  }

  publicConfig() {
    return { publicKey: 'pub_fake', apiUrl: 'https://gw.test' };
  }
}

describe('API (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PAYMENT_GATEWAY)
      .useValue(new FakeGateway())
      .compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    await app.close();
  });

  const product = async (sku: string) => {
    const res = await http.get('/api/v1/products').expect(200);
    return (res.body as { sku: string; id: string; stock: number }[]).find(
      (p) => p.sku === sku,
    )!;
  };

  const checkout = (productId: string, quantity = 1) => ({
    productId,
    quantity,
    customer: {
      email: 'E2E.Buyer@Example.com',
      fullName: 'E2E Buyer',
      phoneNumber: '+573001112233',
    },
    delivery: {
      addressLine1: 'Calle 1 # 2-3',
      city: 'Bogotá',
      region: 'Cundinamarca',
      postalCode: '110111',
    },
  });

  const pay = (id: string, cardToken: string) =>
    http.post(`/api/v1/transactions/${id}/payments`).send({
      cardToken,
      installments: 1,
      acceptTerms: true,
      acceptPersonalDataAuth: true,
    });

  it('GET /api/v1/health', () => http.get('/api/v1/health').expect(200));

  it('GET /api/v1/products returns the seeded catalog', async () => {
    const res = await http.get('/api/v1/products').expect(200);
    expect(res.body.length).toBeGreaterThan(0);
    expect(res.body[0]).toHaveProperty('stock');
  });

  it('GET /api/v1/products/:id rejects malformed ids', () =>
    http.get('/api/v1/products/not-a-uuid').expect(400));

  it('GET /api/v1/checkout/config', async () => {
    const res = await http.get('/api/v1/checkout/config').expect(200);
    expect(res.body).toMatchObject({
      baseFeeInCents: expect.any(Number),
      paymentGateway: { publicKey: 'pub_fake' },
    });
  });

  it('approved checkout: PENDING -> APPROVED, stock decremented, delivery assigned', async () => {
    const before = await product('TS-PB-006');

    const created = await http
      .post('/api/v1/transactions')
      .send(checkout(before.id, 2))
      .expect(201);
    expect(created.body).toMatchObject({ status: 'PENDING', quantity: 2 });
    expect(created.body.reference).toMatch(/^TS-/);

    const paid = await pay(created.body.id, 'tok_test_approved_123').expect(
      200,
    );
    expect(paid.body.payment).toMatchObject({ cardLastFour: '4242' });

    const final = await http
      .get(`/api/v1/transactions/${created.body.id}`)
      .expect(200);
    expect(final.body.status).toBe('APPROVED');
    expect(final.body.delivery).toMatchObject({
      status: 'ASSIGNED',
      quantity: 2,
      recipientName: 'E2E Buyer',
    });

    expect((await product('TS-PB-006')).stock).toBe(before.stock - 2);

    const customer = await http
      .get(`/api/v1/customers/${final.body.customerId}`)
      .expect(200);
    expect(customer.body.email).toBe('e***@example.com');

    await http.get(`/api/v1/deliveries/${final.body.delivery.id}`).expect(200);
    await pay(created.body.id, 'tok_test_approved_123').expect(409);
  });

  it('declined checkout keeps stock and cancels the delivery', async () => {
    const before = await product('TS-PB-006');
    const created = await http
      .post('/api/v1/transactions')
      .send(checkout(before.id))
      .expect(201);
    await pay(created.body.id, 'tok_test_declined_123').expect(200);

    const final = await http
      .get(`/api/v1/transactions/${created.body.id}`)
      .expect(200);
    expect(final.body).toMatchObject({
      status: 'DECLINED',
      statusMessage: 'Declined (fake)',
    });
    expect(final.body.delivery.status).toBe('CANCELLED');
    expect((await product('TS-PB-006')).stock).toBe(before.stock);
  });

  it('validates input and stock', async () => {
    const p = await product('TS-SP-005');
    await http
      .post('/api/v1/transactions')
      .send({ ...checkout(p.id), extra: 'nope' })
      .expect(400);
    await http
      .post('/api/v1/transactions')
      .send({ ...checkout(p.id), customer: { email: 'bad' } })
      .expect(400);
    await http
      .post('/api/v1/transactions')
      .send(checkout('3f6c1a52-7d0e-4c55-9a8e-1b2c3d4e5f60'))
      .expect(404);
    if (p.stock < 5) {
      await http
        .post('/api/v1/transactions')
        .send(checkout(p.id, 5))
        .expect(409);
    }
  });

  it('requires terms acceptance and a card token (never raw card data)', async () => {
    const p = await product('TS-PB-006');
    const created = await http
      .post('/api/v1/transactions')
      .send(checkout(p.id))
      .expect(201);
    await http
      .post(`/api/v1/transactions/${created.body.id}/payments`)
      .send({
        cardToken: 'tok_x_12345678',
        installments: 1,
        acceptTerms: false,
        acceptPersonalDataAuth: true,
      })
      .expect(400);
    await http
      .post(`/api/v1/transactions/${created.body.id}/payments`)
      .send({
        cardToken: '4242424242424242',
        cvc: '123',
        installments: 1,
        acceptTerms: true,
        acceptPersonalDataAuth: true,
      })
      .expect(400);
  });

  it('sends security headers', async () => {
    const res = await http.get('/api/v1/health').expect(200);
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['ratelimit-policy']).toBeDefined();
  });
});
