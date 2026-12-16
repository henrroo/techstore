import { Inject, Injectable } from '@nestjs/common';
import { AppErrors, type AppError } from '../../../shared/domain/app-error.js';
import {
  err,
  fromPromise,
  ok,
  type Result,
} from '../../../shared/domain/result.js';
import type { Customer } from '../../customers/domain/customer.js';
import {
  CUSTOMER_REPOSITORY,
  type CustomerRepositoryPort,
} from '../../customers/domain/customer.repository.port.js';
import type { Delivery } from '../../deliveries/domain/delivery.js';
import {
  DELIVERY_REPOSITORY,
  type DeliveryRepositoryPort,
} from '../../deliveries/domain/delivery.repository.port.js';
import {
  PAYMENT_GATEWAY,
  type AcceptanceTokens,
  type CardPaymentRequest,
  type GatewayFailure,
  type PaymentGatewayPort,
} from '../domain/payment-gateway.port.js';
import type { Transaction } from '../domain/transaction.js';
import {
  TRANSACTION_REPOSITORY,
  type TransactionRepositoryPort,
} from '../domain/transaction.repository.port.js';
import { PaymentResultService } from './payment-result.service.js';
import { loadTransaction } from './transaction-loader.js';

export interface PayTransactionInput {
  cardToken: string;
  installments: number;
}

interface PaymentContext {
  transaction: Transaction;
  customer: Customer;
  delivery: Delivery;
}

const gatewayDown = (failure: GatewayFailure): AppError =>
  AppErrors.paymentGateway(
    `Payment provider unavailable: ${failure.message}`,
    failure,
  );

/** Step 5.2 of the checkout: charge the tokenized card for a PENDING transaction. */
@Injectable()
export class PayTransactionUseCase {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactions: TransactionRepositoryPort,
    @Inject(CUSTOMER_REPOSITORY)
    private readonly customers: CustomerRepositoryPort,
    @Inject(DELIVERY_REPOSITORY)
    private readonly deliveries: DeliveryRepositoryPort,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGatewayPort,
    private readonly paymentResult: PaymentResultService,
  ) {}

  async execute(
    id: string,
    input: PayTransactionInput,
  ): Promise<Result<Transaction, AppError>> {
    const transaction = (await loadTransaction(this.transactions, id)).andThen(
      (t) => this.ensurePayable(t),
    );
    const context = await transaction.andThenAsync((t) => this.loadContext(t));
    const tokens = await context.andThenAsync(async (ctx) =>
      (await this.gateway.getAcceptanceTokens())
        .mapErr(gatewayDown)
        .map((acceptance) => ({ ctx, acceptance })),
    );
    return tokens.andThenAsync(({ ctx, acceptance }) =>
      this.charge(ctx, acceptance, input),
    );
  }

  private ensurePayable(t: Transaction): Result<Transaction, AppError> {
    if (t.status !== 'PENDING') {
      return err(
        AppErrors.conflict(`Transaction ${t.reference} is already ${t.status}`),
      );
    }
    if (t.gatewayTransactionId) {
      return err(
        AppErrors.conflict(
          `Transaction ${t.reference} already has a payment in progress`,
        ),
      );
    }
    return ok(t);
  }

  private async loadContext(
    transaction: Transaction,
  ): Promise<Result<PaymentContext, AppError>> {
    const loaded = await fromPromise(
      Promise.all([
        this.customers.findById(transaction.customerId),
        this.deliveries.findByTransactionId(transaction.id),
      ]),
      (cause) => AppErrors.unexpected('Could not load checkout data', cause),
    );
    return loaded.andThen(([customer, delivery]) =>
      customer && delivery
        ? ok({ transaction, customer, delivery })
        : err(
            AppErrors.unexpected(
              `Checkout data missing for ${transaction.reference}`,
            ),
          ),
    );
  }

  private async charge(
    { transaction, customer, delivery }: PaymentContext,
    acceptance: AcceptanceTokens,
    input: PayTransactionInput,
  ): Promise<Result<Transaction, AppError>> {
    const request: CardPaymentRequest = {
      reference: transaction.reference,
      amountInCents: transaction.totalAmountInCents,
      currency: transaction.currency,
      customerEmail: customer.email,
      cardToken: input.cardToken,
      installments: input.installments,
      acceptanceToken: acceptance.acceptanceToken,
      personalDataAuthToken: acceptance.personalDataAuthToken,
      customer: {
        fullName: customer.fullName,
        phoneNumber: customer.phoneNumber,
      },
      shipping: {
        addressLine1: delivery.addressLine1,
        addressLine2: delivery.addressLine2,
        city: delivery.city,
        region: delivery.region,
        country: delivery.country,
        postalCode: delivery.postalCode,
        recipientName: delivery.recipientName,
        phoneNumber: delivery.phoneNumber,
      },
    };

    return (await this.gateway.createCardPayment(request)).match({
      ok: (payment) => this.paymentResult.apply(transaction, payment),
      err: (failure) =>
        failure.kind === 'REJECTED'
          ? this.paymentResult.reject(transaction, failure.message)
          : Promise.resolve(err(gatewayDown(failure))),
    });
  }
}
