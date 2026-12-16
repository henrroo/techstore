export const TRANSACTION_STATUSES = [
  'PENDING',
  'APPROVED',
  'DECLINED',
  'VOIDED',
  'ERROR',
] as const;

export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];
export type FinalTransactionStatus = Exclude<TransactionStatus, 'PENDING'>;

export const isFinalStatus = (
  status: TransactionStatus,
): status is FinalTransactionStatus => status !== 'PENDING';

export interface PaymentDetails {
  readonly gatewayTransactionId: string;
  readonly paymentMethodType: string | null;
  readonly cardBrand: string | null;
  readonly cardLastFour: string | null;
}

export interface Transaction {
  readonly id: string;
  readonly reference: string;
  readonly productId: string;
  readonly customerId: string;
  readonly quantity: number;
  readonly unitPriceInCents: number;
  readonly productAmountInCents: number;
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
  readonly totalAmountInCents: number;
  readonly currency: string;
  readonly status: TransactionStatus;
  readonly statusMessage: string | null;
  readonly gatewayTransactionId: string | null;
  readonly paymentMethodType: string | null;
  readonly cardBrand: string | null;
  readonly cardLastFour: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly finalizedAt: Date | null;
}
