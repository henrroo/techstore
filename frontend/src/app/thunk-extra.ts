import { checkoutApi, type CheckoutApi } from '../features/checkout/api/checkout.api';
import { tokenizeCard } from '../features/checkout/api/gateway.api';

/** Side-effect dependencies injected into thunks (swapped by fakes in tests). */
export interface ThunkExtra {
  checkoutApi: CheckoutApi;
  tokenizeCard: typeof tokenizeCard;
  sleep: (ms: number) => Promise<void>;
  pollIntervalMs: number;
  maxPollAttempts: number;
}

export const defaultThunkExtra: ThunkExtra = {
  checkoutApi,
  tokenizeCard,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  pollIntervalMs: 2000,
  maxPollAttempts: 30,
};
