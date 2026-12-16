/**
 * PENDING   -> waiting for the payment result
 * ASSIGNED  -> payment approved and the unit was taken from stock for this customer
 * BACKORDER -> payment approved but stock ran out meanwhile (needs manual follow-up)
 * CANCELLED -> payment declined / voided / errored
 */
export type DeliveryStatus = 'PENDING' | 'ASSIGNED' | 'BACKORDER' | 'CANCELLED';

export interface DeliveryAddress {
  readonly recipientName: string;
  readonly phoneNumber: string;
  readonly addressLine1: string;
  readonly addressLine2: string | null;
  readonly city: string;
  readonly region: string;
  readonly postalCode: string | null;
  readonly country: string;
}

export interface Delivery extends DeliveryAddress {
  readonly id: string;
  readonly transactionId: string;
  readonly customerId: string;
  readonly productId: string;
  readonly quantity: number;
  readonly status: DeliveryStatus;
}
