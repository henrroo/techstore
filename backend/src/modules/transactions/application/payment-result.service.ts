import { Inject, Injectable } from '@nestjs/common';
import { AppErrors, type AppError } from '../../../shared/domain/app-error.js';
import {
  err,
  fromPromise,
  ok,
  type Result,
} from '../../../shared/domain/result.js';
import { loadTransaction } from './transaction-loader.js';
import type { GatewayPayment } from '../domain/payment-gateway.port.js';
import {
  isFinalStatus,
  type FinalTransactionStatus,
  type PaymentDetails,
  type Transaction,
} from '../domain/transaction.js';
import {
  TRANSACTION_REPOSITORY,
  type TransactionRepositoryPort,
} from '../domain/transaction.repository.port.js';

/**
 * Applies what the gateway reported to our transaction (step 5.3): records the
 * payment, and once it is final updates the status, stock and delivery atomically.
 * Shared by the pay, polling and webhook flows; safe to call more than once.
 */
@Injectable()
export class PaymentResultService {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactions: TransactionRepositoryPort,
  ) {}

  async apply(
    transaction: Transaction,
    payment: GatewayPayment,
  ): Promise<Result<Transaction, AppError>> {
    if (payment.amountInCents !== transaction.totalAmountInCents) {
      return err(
        AppErrors.validation(
          `Payment amount does not match transaction ${transaction.reference}`,
        ),
      );
    }
    const details: PaymentDetails = {
      gatewayTransactionId: payment.id,
      paymentMethodType: payment.paymentMethodType,
      cardBrand: payment.cardBrand,
      cardLastFour: payment.cardLastFour,
    };

    if (!isFinalStatus(payment.status)) {
      return transaction.gatewayTransactionId
        ? ok(transaction)
        : fromPromise(
            this.transactions.attachPayment(transaction.id, details),
            (cause) => AppErrors.unexpected('Could not save payment', cause),
          );
    }
    return this.finalize(
      transaction,
      payment.status,
      payment.statusMessage,
      details,
    );
  }

  /** Closes a transaction whose payment could not even be created at the gateway. */
  reject(
    transaction: Transaction,
    message: string,
  ): Promise<Result<Transaction, AppError>> {
    return this.finalize(transaction, 'ERROR', message, null);
  }

  private async finalize(
    transaction: Transaction,
    status: FinalTransactionStatus,
    statusMessage: string | null,
    payment: PaymentDetails | null,
  ): Promise<Result<Transaction, AppError>> {
    const finalized = await fromPromise(
      this.transactions.finalize({
        transactionId: transaction.id,
        status,
        statusMessage,
        payment,
      }),
      (cause) => AppErrors.unexpected('Could not finalize transaction', cause),
    );
    return finalized.andThenAsync(() =>
      loadTransaction(this.transactions, transaction.id),
    );
  }
}
