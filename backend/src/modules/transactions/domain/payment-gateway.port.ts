import type { Result } from '../../../shared/domain/result.js';
import type { TransactionStatus } from './transaction.js';

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

export interface AcceptanceTokens {
  readonly acceptanceToken: string;
  readonly personalDataAuthToken: string;
  readonly endUserPolicyUrl: string;
  readonly personalDataAuthUrl: string;
}

export interface CardPaymentRequest {
  readonly reference: string;
  readonly amountInCents: number;
  readonly currency: string;
  readonly customerEmail: string;
  readonly cardToken: string;
  readonly installments: number;
  readonly acceptanceToken: string;
  readonly personalDataAuthToken: string;
  readonly customer: { fullName: string; phoneNumber: string };
  readonly shipping: {
    addressLine1: string;
    addressLine2: string | null;
    city: string;
    region: string;
    country: string;
    postalCode: string | null;
    recipientName: string;
    phoneNumber: string;
  };
}

export interface GatewayPayment {
  readonly id: string;
  readonly reference: string;
  readonly status: TransactionStatus;
  readonly statusMessage: string | null;
  readonly amountInCents: number;
  readonly paymentMethodType: string | null;
  readonly cardBrand: string | null;
  readonly cardLastFour: string | null;
}

/**
 * REJECTED    -> the gateway refused the request (bad token, invalid data...): final.
 * UNAVAILABLE -> network/5xx/timeout: the outcome is unknown, safe to retry later.
 */
export interface GatewayFailure {
  readonly kind: 'REJECTED' | 'UNAVAILABLE';
  readonly message: string;
}

export interface PaymentGatewayPort {
  getAcceptanceTokens(): Promise<Result<AcceptanceTokens, GatewayFailure>>;
  createCardPayment(
    request: CardPaymentRequest,
  ): Promise<Result<GatewayPayment, GatewayFailure>>;
  getPayment(id: string): Promise<Result<GatewayPayment, GatewayFailure>>;
  /** Verifies an incoming event's checksum and extracts the payment it reports. */
  parseEvent(payload: unknown): Result<GatewayPayment, GatewayFailure>;
  /** Public configuration the browser needs to tokenize cards directly with the gateway. */
  publicConfig(): { publicKey: string; apiUrl: string };
}
