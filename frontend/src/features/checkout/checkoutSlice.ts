import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ThunkExtra } from '../../app/thunk-extra';
import { ApiError } from '../../shared/api/http-client';
import type {
  CardForm,
  CardSummary,
  CheckoutConfig,
  CheckoutStep,
  CustomerForm,
  DeliveryForm,
  Transaction,
} from './checkout.types';
import { detectBrand } from './domain/card';
import { normalizePhone } from './domain/delivery';

export type CheckoutActivity = 'idle' | 'tokenizing' | 'paying' | 'polling';

export interface CheckoutState {
  step: CheckoutStep;
  productId: string | null;
  quantity: number;
  customer: CustomerForm;
  delivery: DeliveryForm;
  card: CardSummary | null;
  acceptTerms: boolean;
  acceptPersonalData: boolean;
  transaction: Transaction | null;
  // Transient (not persisted)
  config: CheckoutConfig | null;
  activity: CheckoutActivity;
  error: string | null;
}

export const emptyCustomer: CustomerForm = { fullName: '', email: '', phoneNumber: '' };
export const emptyDelivery: DeliveryForm = {
  addressLine1: '',
  addressLine2: '',
  city: '',
  region: '',
  postalCode: '',
};

export const initialCheckoutState: CheckoutState = {
  step: 'PRODUCT',
  productId: null,
  quantity: 1,
  customer: emptyCustomer,
  delivery: emptyDelivery,
  card: null,
  acceptTerms: false,
  acceptPersonalData: false,
  transaction: null,
  config: null,
  activity: 'idle',
  error: null,
};

interface ThunkApi {
  state: { checkout: CheckoutState };
  extra: ThunkExtra;
  rejectValue: string;
}

export const CARD_EXPIRED_MESSAGE =
  'Your card details expired. Please enter them again to continue.';

const messageOf = (error: unknown, fallback: string): string =>
  error instanceof Error && error.message ? error.message : fallback;

export const fetchCheckoutConfig = createAsyncThunk<CheckoutConfig, void, ThunkApi>(
  'checkout/fetchConfig',
  (_, { extra }) => extra.checkoutApi.getConfig(),
);

export interface DetailsInput {
  card: CardForm;
  installments: number;
  quantity: number;
  customer: CustomerForm;
  delivery: DeliveryForm;
}

/** Step 2 -> 3: tokenizes the card with the gateway; only the token is kept. */
export const submitDetails = createAsyncThunk<
  Omit<DetailsInput, 'card'> & { card: CardSummary },
  DetailsInput,
  ThunkApi
>('checkout/submitDetails', async (input, { dispatch, extra, rejectWithValue }) => {
  try {
    // Always the current gateway settings: a token issued for other keys cannot be charged.
    const config = await dispatch(fetchCheckoutConfig()).unwrap();
    const token = await extra.tokenizeCard(input.card, config.paymentGateway);
    return {
      installments: input.installments,
      quantity: input.quantity,
      customer: input.customer,
      delivery: input.delivery,
      card: {
        token: token.token,
        gatewayKey: config.paymentGateway.publicKey,
        brand: detectBrand(input.card.number) ?? 'VISA',
        lastFour: token.lastFour,
        holder: input.card.holder.trim(),
        installments: input.installments,
      },
    };
  } catch (error) {
    return rejectWithValue(messageOf(error, 'Could not validate the card'));
  }
});

async function pollUntilFinal(id: string, extra: ThunkExtra): Promise<Transaction> {
  let transaction = await extra.checkoutApi.getTransaction(id);
  for (let attempt = 1; transaction.status === 'PENDING' && attempt < extra.maxPollAttempts; attempt++) {
    await extra.sleep(extra.pollIntervalMs);
    transaction = await extra.checkoutApi.getTransaction(id);
  }
  return transaction;
}

/** Step 3 -> 4: create the PENDING transaction, pay it, then wait for the final status. */
export const payOrder = createAsyncThunk<Transaction, void, ThunkApi>(
  'checkout/pay',
  async (_, { getState, dispatch, extra, rejectWithValue }) => {
    const state = getState().checkout;
    if (!state.productId || !state.card) return rejectWithValue('Checkout data is incomplete');

    try {
      if (!state.transaction?.payment) {
        // The gateway keys may have changed since the card was tokenized (e.g. a resumed
        // checkout): such a token would be refused, so ask for the card again instead.
        const config = await dispatch(fetchCheckoutConfig()).unwrap();
        if (config.paymentGateway.publicKey !== state.card.gatewayKey) {
          dispatch(backToDetails());
          return rejectWithValue(CARD_EXPIRED_MESSAGE);
        }
      }

      let transaction = state.transaction;
      if (!transaction) {
        const { delivery, customer } = state;
        transaction = await extra.checkoutApi.createTransaction({
          productId: state.productId,
          quantity: state.quantity,
          customer: {
            fullName: customer.fullName.trim(),
            email: customer.email.trim(),
            phoneNumber: normalizePhone(customer.phoneNumber),
          },
          delivery: {
            addressLine1: delivery.addressLine1.trim(),
            city: delivery.city.trim(),
            region: delivery.region,
            ...(delivery.addressLine2.trim() && { addressLine2: delivery.addressLine2.trim() }),
            ...(delivery.postalCode && { postalCode: delivery.postalCode }),
          },
        });
        // Persisted right away: a refresh from here on resumes this same transaction.
        dispatch(transactionUpdated(transaction));
      }

      if (transaction.status === 'PENDING' && !transaction.payment) {
        try {
          transaction = await extra.checkoutApi.pay(transaction.id, {
            cardToken: state.card.token,
            installments: state.card.installments,
            acceptTerms: state.acceptTerms,
            acceptPersonalDataAuth: state.acceptPersonalData,
          });
          dispatch(transactionUpdated(transaction));
        } catch (error) {
          // 409: already paid (e.g. a previous attempt went through): just follow it up.
          if (!(error instanceof ApiError && error.status === 409)) throw error;
        }
      }
      dispatch(pollingStarted());
      return await pollUntilFinal(transaction.id, extra);
    } catch (error) {
      return rejectWithValue(messageOf(error, 'The payment could not be processed'));
    }
  },
);

/** After a refresh: keep following a transaction that was already paid. */
export const resumePayment = createAsyncThunk<Transaction, void, ThunkApi>(
  'checkout/resume',
  async (_, { getState, extra, rejectWithValue }) => {
    const { transaction } = getState().checkout;
    if (!transaction) return rejectWithValue('Nothing to resume');
    try {
      return await pollUntilFinal(transaction.id, extra);
    } catch (error) {
      return rejectWithValue(messageOf(error, 'Could not check the payment status'));
    }
  },
);

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState: initialCheckoutState,
  reducers: {
    checkoutStarted(state, action: PayloadAction<string>) {
      state.step = 'DETAILS';
      state.productId = action.payload;
      state.quantity = 1;
      state.card = null;
      state.transaction = null;
      state.acceptTerms = false;
      state.acceptPersonalData = false;
      state.error = null;
    },
    checkoutClosed(state) {
      state.step = 'PRODUCT';
      state.card = null;
      state.transaction = null;
      state.error = null;
    },
    backToDetails(state) {
      state.step = 'DETAILS';
      state.card = null; // card data must be entered again
      if (state.transaction && !state.transaction.payment) state.transaction = null;
      state.error = null;
    },
    termsToggled(state, action: PayloadAction<{ field: 'acceptTerms' | 'acceptPersonalData'; value: boolean }>) {
      state[action.payload.field] = action.payload.value;
    },
    transactionUpdated(state, action: PayloadAction<Transaction>) {
      state.transaction = action.payload;
    },
    pollingStarted(state) {
      state.activity = 'polling';
    },
    checkoutFinished(state) {
      // Keep contact/delivery data to prefill the next purchase; drop payment data.
      state.step = 'PRODUCT';
      state.productId = null;
      state.card = null;
      state.transaction = null;
      state.acceptTerms = false;
      state.acceptPersonalData = false;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCheckoutConfig.fulfilled, (state, action) => {
        state.config = action.payload;
      })
      .addCase(fetchCheckoutConfig.rejected, (state) => {
        state.error = 'Payment options are unavailable right now. Please try again.';
      })
      .addCase(submitDetails.pending, (state) => {
        state.activity = 'tokenizing';
        state.error = null;
      })
      .addCase(submitDetails.fulfilled, (state, action) => {
        const { card, quantity, customer, delivery } = action.payload;
        Object.assign(state, { card, quantity, customer, delivery, step: 'SUMMARY', activity: 'idle' });
      })
      .addCase(submitDetails.rejected, (state, action) => {
        state.activity = 'idle';
        state.error = action.payload ?? 'Could not validate the card';
      })
      .addCase(payOrder.pending, (state) => {
        state.activity = 'paying';
        state.error = null;
      })
      .addCase(payOrder.fulfilled, (state, action) => {
        state.activity = 'idle';
        state.transaction = action.payload;
        state.step = 'RESULT';
      })
      .addCase(payOrder.rejected, (state, action) => {
        state.activity = 'idle';
        state.error = action.payload ?? 'The payment could not be processed';
      })
      .addCase(resumePayment.pending, (state) => {
        state.activity = 'polling';
      })
      .addCase(resumePayment.fulfilled, (state, action) => {
        state.activity = 'idle';
        state.transaction = action.payload;
        state.step = 'RESULT';
      })
      .addCase(resumePayment.rejected, (state, action) => {
        state.activity = 'idle';
        state.error = action.payload ?? null;
      });
  },
});

export const {
  checkoutStarted,
  checkoutClosed,
  backToDetails,
  termsToggled,
  transactionUpdated,
  pollingStarted,
  checkoutFinished,
} = checkoutSlice.actions;
export const checkoutReducer = checkoutSlice.reducer;

/** The part of the checkout that survives a refresh. Raw card data is never part of it. */
export type PersistedCheckout = Omit<CheckoutState, 'config' | 'activity' | 'error'>;

export const selectPersistedCheckout = ({
  config: _config,
  activity: _activity,
  error: _error,
  ...persisted
}: CheckoutState): PersistedCheckout => persisted;
