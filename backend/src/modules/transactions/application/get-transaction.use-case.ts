import { Inject, Injectable, Logger } from '@nestjs/common';
import { AppErrors, type AppError } from '../../../shared/domain/app-error.js';
import { fromPromise, ok, type Result } from '../../../shared/domain/result.js';
import type { Delivery } from '../../deliveries/domain/delivery.js';
import {
  DELIVERY_REPOSITORY,
  type DeliveryRepositoryPort,
} from '../../deliveries/domain/delivery.repository.port.js';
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
import { loadTransaction } from './transaction-loader.js';

export interface TransactionWithDelivery {
  transaction: Transaction;
  delivery: Delivery | null;
}

/**
 * Returns the transaction, first syncing it with the gateway while it is still
 * PENDING (so the client can poll for the final status without webhooks).
 */
@Injectable()
export class GetTransactionUseCase {
  private readonly logger = new Logger(GetTransactionUseCase.name);

  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactions: TransactionRepositoryPort,
    @Inject(DELIVERY_REPOSITORY)
    private readonly deliveries: DeliveryRepositoryPort,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGatewayPort,
    private readonly paymentResult: PaymentResultService,
  ) {}

  async execute(
    id: string,
  ): Promise<Result<TransactionWithDelivery, AppError>> {
    const loaded = await loadTransaction(this.transactions, id);
    const synced = await loaded.andThenAsync((t) => this.sync(t));
    return synced.andThenAsync(async (transaction) =>
      (
        await fromPromise(
          this.deliveries.findByTransactionId(transaction.id),
          (cause) => AppErrors.unexpected('Could not load delivery', cause),
        )
      ).map((delivery) => ({ transaction, delivery })),
    );
  }

  private async sync(
    transaction: Transaction,
  ): Promise<Result<Transaction, AppError>> {
    if (transaction.status !== 'PENDING' || !transaction.gatewayTransactionId) {
      return ok(transaction);
    }
    const payment = await this.gateway.getPayment(
      transaction.gatewayTransactionId,
    );
    return payment.match({
      ok: (p) => this.paymentResult.apply(transaction, p),
      // The gateway being slow must not break reads: keep the last known state.
      err: (failure) => {
        this.logger.warn(
          `Could not sync ${transaction.reference}: ${failure.message}`,
        );
        return Promise.resolve(ok(transaction));
      },
    });
  }
}
