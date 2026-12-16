export interface CheckoutFees {
  readonly baseFeeInCents: number;
  readonly deliveryFeeInCents: number;
}

export interface CheckoutAmounts extends CheckoutFees {
  readonly unitPriceInCents: number;
  readonly productAmountInCents: number;
  readonly totalAmountInCents: number;
}

export const CHECKOUT_FEES = Symbol('CHECKOUT_FEES');

/** Product amount + base fee (always) + delivery fee. All integers in cents. */
export function calculateAmounts(
  unitPriceInCents: number,
  quantity: number,
  fees: CheckoutFees,
): CheckoutAmounts {
  const productAmountInCents = unitPriceInCents * quantity;
  return {
    unitPriceInCents,
    productAmountInCents,
    baseFeeInCents: fees.baseFeeInCents,
    deliveryFeeInCents: fees.deliveryFeeInCents,
    totalAmountInCents:
      productAmountInCents + fees.baseFeeInCents + fees.deliveryFeeInCents,
  };
}
