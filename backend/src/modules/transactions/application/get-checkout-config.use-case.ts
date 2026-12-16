import { Inject, Injectable } from '@nestjs/common';
import { AppErrors, type AppError } from '../../../shared/domain/app-error.js';
import type { Result } from '../../../shared/domain/result.js';
import {
  PAYMENT_GATEWAY,
  type PaymentGatewayPort,
} from '../domain/payment-gateway.port.js';
import { CHECKOUT_FEES, type CheckoutFees } from '../domain/pricing.js';

export interface CheckoutConfig {
  currency: string;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  terms: { endUserPolicyUrl: string; personalDataAuthUrl: string };
  paymentGateway: { publicKey: string; apiUrl: string };
}

/** Everything the checkout UI needs: fees, legal terms to accept and the tokenization key. */
@Injectable()
export class GetCheckoutConfigUseCase {
  constructor(
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGatewayPort,
    @Inject(CHECKOUT_FEES) private readonly fees: CheckoutFees,
  ) {}

  async execute(): Promise<Result<CheckoutConfig, AppError>> {
    return (await this.gateway.getAcceptanceTokens())
      .mapErr((failure) =>
        AppErrors.paymentGateway(
          `Payment provider unavailable: ${failure.message}`,
        ),
      )
      .map((acceptance) => ({
        currency: 'COP',
        baseFeeInCents: this.fees.baseFeeInCents,
        deliveryFeeInCents: this.fees.deliveryFeeInCents,
        terms: {
          endUserPolicyUrl: acceptance.endUserPolicyUrl,
          personalDataAuthUrl: acceptance.personalDataAuthUrl,
        },
        paymentGateway: this.gateway.publicConfig(),
      }));
  }
}
