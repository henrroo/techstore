/**
 * Versioned localStorage persistence so the checkout can be resumed after a refresh.
 * Never persist raw card data here: only tokens/ids returned by the APIs.
 */
const STORAGE_KEY = 'techstore:state';
// v2: card tokens carry the gateway key they were issued for (v1 progress is discarded).
const VERSION = 2;

interface Envelope<T> {
  version: number;
  savedAt: number;
  data: T;
}

export function loadState<T>(storage: Storage = window.localStorage): T | undefined {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return undefined;
    const envelope = JSON.parse(raw) as Envelope<T>;
    return envelope.version === VERSION ? envelope.data : undefined;
  } catch {
    return undefined;
  }
}

export function saveState<T>(data: T, storage: Storage = window.localStorage): void {
  try {
    const envelope: Envelope<T> = { version: VERSION, savedAt: Date.now(), data };
    storage.setItem(STORAGE_KEY, JSON.stringify(envelope));
  } catch {
    // Storage full or unavailable (private mode): the app keeps working in memory.
  }
}

export function clearState(storage: Storage = window.localStorage): void {
  storage.removeItem(STORAGE_KEY);
}
