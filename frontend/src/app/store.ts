import { combineReducers, configureStore } from '@reduxjs/toolkit';
import {
  checkoutReducer,
  initialCheckoutState,
  selectPersistedCheckout,
  type PersistedCheckout,
} from '../features/checkout/checkoutSlice';
import { catalogReducer } from '../features/products/catalogSlice';
import { productsReducer } from '../features/products/productsSlice';
import { loadState, saveState } from '../shared/storage/persistence';
import { defaultThunkExtra, type ThunkExtra } from './thunk-extra';

export const rootReducer = combineReducers({
  products: productsReducer,
  catalog: catalogReducer,
  checkout: checkoutReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

export function makeStore(
  preloadedState?: Partial<RootState>,
  extra: ThunkExtra = defaultThunkExtra,
) {
  return configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefault) => getDefault({ thunk: { extraArgument: extra } }),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];

interface PersistedState {
  checkout: PersistedCheckout;
}

/** Rebuilds the state saved before a refresh (checkout progress only). */
export function loadPersistedState(storage?: Storage): Partial<RootState> | undefined {
  const saved = loadState<PersistedState>(storage);
  if (!saved?.checkout) return undefined;
  return { checkout: { ...initialCheckoutState, ...saved.checkout } };
}

/** Saves the checkout progress whenever it changes. */
export function persistStore(store: AppStore, storage?: Storage): () => void {
  let last = store.getState().checkout;
  return store.subscribe(() => {
    const current = store.getState().checkout;
    if (current === last) return;
    last = current;
    saveState<PersistedState>({ checkout: selectPersistedCheckout(current) }, storage);
  });
}
