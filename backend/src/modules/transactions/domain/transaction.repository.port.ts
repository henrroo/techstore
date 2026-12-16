import type { DeliveryAddress } from '../../deliveries/domain/delivery.js';
import type { CheckoutAmounts } from './pricing.js';
import type {
  FinalTransactionStatus,
  PaymentDetails,
  Transaction,
} from './transaction.js';

export const TRANSACTION_REPOSITORY = Symbol('TRANSACTION_REPOSITORY');

export interface NewTransaction {
  readonly reference: string;
  readonly productId: string;
  readonly customerId: string;
  readonly quantity: number;
  readonly currency: string;
  readonly amounts: CheckoutAmounts;
  readonly delivery: DeliveryAddress;
}

export interface FinalizeCommand {
  readonly transactionId: string;
  readonly status: FinalTransactionStatus;
  readonly statusMessage: string | null;
  readonly payment: PaymentDetails | null;
}

/**
 * APPLIED       -> this call moved the transaction out of PENDING
 * ALREADY_FINAL -> someone else (webhook / poll) finalized it first; nothing changed
 */
export type FinalizeOutcome = 'APPLIED' | 'ALREADY_FINAL';

export interface TransactionRepositoryPort {
  /** Persists the PENDING transaction and its PENDING delivery atomically. */
  create(data: NewTransaction): Promise<Transaction>;
  findById(id: string): Promise<Transaction | null>;
  findByReference(reference: string): Promise<Transaction | null>;
  /** Links the gateway payment while the transaction is still PENDING. */
  attachPayment(id: string, payment: PaymentDetails): Promise<Transaction>;
  /**
   * Atomically: PENDING -> final status; when APPROVED decrements stock and assigns
   * the delivery (BACKORDER if stock ran out); otherwise cancels the delivery.
   */
  finalize(command: FinalizeCommand): Promise<FinalizeOutcome>;
}
