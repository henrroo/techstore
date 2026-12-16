import { Inject, Injectable } from '@nestjs/common';
import { AppErrors, type AppError } from '../../../shared/domain/app-error.js';
import {
  err,
  fromPromise,
  ok,
  type Result,
} from '../../../shared/domain/result.js';
import {
  PAYMENT_GATEWAY,
  type PaymentGatewayPort,
} from '../domain/payment-gateway.port.js';
import type { Transaction } from '../domain/transaction.js';
import {
  TRANSACTION_REPOSITORY,
  type TransactionRepositoryPort,
} from '../domain/transaction.repository.port.js';
import { PaymentResultService } from './payment-result.service.js';

/** Webhook flow: the gateway pushes the final status of a payment. */
@Injectable()
export class HandlePaymentEventUseCase {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactions: TransactionRepositoryPort,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGatewayPort,
    private readonly paymentResult: PaymentResultService,
  ) {}

  async execute(payload: unknown): Promise<Result<Transaction, AppError>> {
    const payment = this.gateway
      .parseEvent(payload)
      .mapErr((failure) => AppErrors.validation(failure.message));

    const pair = await payment.andThenAsync(async (p) => {
      const found = await fromPromise(
        this.transactions.findByReference(p.reference),
        (cause) => AppErrors.unexpected('Could not load transaction', cause),
      );
      return found.andThen((t) =>
        t
          ? ok({ transaction: t, payment: p })
          : err(AppErrors.notFound(`Unknown reference ${p.reference}`)),
      );
    });

    return pair.andThenAsync(({ transaction, payment: p }) =>
      this.paymentResult.apply(transaction, p),
    );
  }
}
