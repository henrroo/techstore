import { randomBytes } from 'node:crypto';

/** Unique, non-guessable merchant reference, e.g. TS-20261216-9f2c4a1b7e3d. */
export function generateReference(now: Date = new Date()): string {
  const day = now.toISOString().slice(0, 10).replaceAll('-', '');
  return `TS-${day}-${randomBytes(6).toString('hex')}`;
}
