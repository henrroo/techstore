import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { AppErrors } from '../../../../shared/domain/app-error.js';
import { err, ok } from '../../../../shared/domain/result.js';
import type { CreateTransactionUseCase } from '../../application/create-transaction.use-case.js';
import type { GetCheckoutConfigUseCase } from '../../application/get-checkout-config.use-case.js';
import type { GetTransactionUseCase } from '../../application/get-transaction.use-case.js';
import type { HandlePaymentEventUseCase } from '../../application/handle-payment-event.use-case.js';
import type { PayTransactionUseCase } from '../../application/pay-transaction.use-case.js';
import {
  buildDelivery,
  buildTransaction,
  TX_ID,
} from '../../transactions.spec-helpers.js';
import { CheckoutController } from './checkout.controller.js';
import type { CreateTransactionDto } from './dto/create-transaction.dto.js';
import { TransactionResponseDto } from './dto/transaction.response.dto.js';
import { PaymentWebhookController } from './payment-webhook.controller.js';
import { TransactionsController } from './transactions.controller.js';

const useCase = <T>(result: unknown) =>
  ({ execute: jest.fn().mockResolvedValue(result) }) as unknown as T;

describe('Transactions HTTP adapters', () => {
  describe('TransactionsController', () => {
    const build = (results: {
      create?: unknown;
      pay?: unknown;
      get?: unknown;
    }) =>
      new TransactionsController(
        useCase<CreateTransactionUseCase>(results.create),
        useCase<PayTransactionUseCase>(results.pay),
        useCase<GetTransactionUseCase>(results.get),
      );

    it('POST /transactions returns the transaction number and amounts', async () => {
      const controller = build({ create: ok(buildTransaction()) });
      const res = await controller.create({} as CreateTransactionDto);
      expect(res).toMatchObject({
        reference: 'TS-20261216-abcdef123456',
        status: 'PENDING',
        amounts: { totalAmountInCents: 36290000, currency: 'COP' },
        payment: null,
        finalizedAt: null,
      });
      expect(res.delivery).toBeUndefined();
    });

    it('POST /transactions maps stock conflicts to 409', async () => {
      const controller = build({
        create: err(AppErrors.conflict('sold out')),
      });
      await expect(
        controller.create({} as CreateTransactionDto),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('POST /transactions/:id/payments forwards only token and installments', async () => {
      const paid = buildTransaction({
        gatewayTransactionId: 'gw-1',
        paymentMethodType: 'CARD',
        cardBrand: 'VISA',
        cardLastFour: '4242',
      });
      const controller = build({ pay: ok(paid) });
      const res = await controller.pay(TX_ID, {
        cardToken: 'tok_1',
        installments: 1,
        acceptTerms: true,
        acceptPersonalDataAuth: true,
      });
      expect(res.payment).toEqual({
        method: 'CARD',
        cardBrand: 'VISA',
        cardLastFour: '4242',
      });
    });

    it('POST /transactions/:id/payments maps gateway outages to 502', async () => {
      const controller = build({
        pay: err(AppErrors.paymentGateway('down')),
      });
      await expect(
        controller.pay(TX_ID, {
          cardToken: 'tok_1',
          installments: 1,
          acceptTerms: true,
          acceptPersonalDataAuth: true,
        }),
      ).rejects.toBeInstanceOf(BadGatewayException);
    });

    it('GET /transactions/:id includes the delivery', async () => {
      const finalized = buildTransaction({
        status: 'APPROVED',
        finalizedAt: new Date('2026-12-16T10:01:00Z'),
      });
      const controller = build({
        get: ok({
          transaction: finalized,
          delivery: buildDelivery({ status: 'ASSIGNED' }),
        }),
      });
      const res = await controller.findOne(TX_ID);
      expect(res.delivery?.status).toBe('ASSIGNED');
      expect(res.finalizedAt).toBe('2026-12-16T10:01:00.000Z');
    });

    it('GET /transactions/:id returns delivery null when missing', () => {
      expect(
        TransactionResponseDto.from(buildTransaction(), null).delivery,
      ).toBeNull();
    });
  });

  it('GET /checkout/config returns the config', async () => {
    const config = { currency: 'COP' };
    const controller = new CheckoutController(
      useCase<GetCheckoutConfigUseCase>(ok(config)),
    );
    await expect(controller.config()).resolves.toBe(config);
  });

  describe('PaymentWebhookController', () => {
    it('acknowledges processed events', async () => {
      const controller = new PaymentWebhookController(
        useCase<HandlePaymentEventUseCase>(ok(buildTransaction())),
      );
      await expect(controller.receive({})).resolves.toEqual({
        received: true,
      });
    });

    it('answers 400 for invalid signatures', async () => {
      const controller = new PaymentWebhookController(
        useCase<HandlePaymentEventUseCase>(
          err(AppErrors.validation('Invalid event signature')),
        ),
      );
      await expect(controller.receive({})).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });
});
