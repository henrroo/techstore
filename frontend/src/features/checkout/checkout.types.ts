export type CheckoutStep = 'PRODUCT' | 'DETAILS' | 'SUMMARY' | 'RESULT';

export type CardBrand = 'VISA' | 'MASTERCARD';

export type TransactionStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';

export type DeliveryStatus = 'PENDING' | 'ASSIGNED' | 'BACKORDER' | 'CANCELLED';

/** Raw card input. Lives only in the form component: never stored in Redux or localStorage. */
export interface CardForm {
  number: string;
  holder: string;
  expiry: string; // MM/YY
  cvc: string;
}

/** What remains of the card after tokenization: safe to keep in the store. */
export interface CardSummary {
  token: string;
  /** Gateway public key the token was issued for: a token only works in that environment. */
  gatewayKey: string;
  brand: CardBrand;
  lastFour: string;
  holder: string;
  installments: number;
}

export interface CustomerForm {
  fullName: string;
  email: string;
  phoneNumber: string;
}

export interface DeliveryForm {
  addressLine1: string;
  addressLine2: string;
  city: string;
  region: string;
  postalCode: string;
}

export interface CheckoutConfig {
  currency: string;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  terms: { endUserPolicyUrl: string; personalDataAuthUrl: string };
  paymentGateway: { publicKey: string; apiUrl: string };
}

export interface Transaction {
  id: string;
  reference: string;
  status: TransactionStatus;
  statusMessage: string | null;
  productId: string;
  quantity: number;
  amounts: {
    unitPriceInCents: number;
    productAmountInCents: number;
    baseFeeInCents: number;
    deliveryFeeInCents: number;
    totalAmountInCents: number;
    currency: string;
  };
  payment: { method: string | null; cardBrand: string | null; cardLastFour: string | null } | null;
  delivery?: {
    id: string;
    status: DeliveryStatus;
    recipientName: string;
    addressLine1: string;
    city: string;
    region: string;
  } | null;
  createdAt: string;
  finalizedAt: string | null;
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>;
