import { maskEmail, maskPhone } from '../../customers/domain/masking.js';
import { calculateAmounts } from './pricing.js';
import { generateReference } from './reference.js';
import { isFinalStatus } from './transaction.js';

describe('transactions domain', () => {
  it('adds base and delivery fees to the product amount', () => {
    expect(
      calculateAmounts(1000, 3, { baseFeeInCents: 50, deliveryFeeInCents: 70 }),
    ).toEqual({
      unitPriceInCents: 1000,
      productAmountInCents: 3000,
      baseFeeInCents: 50,
      deliveryFeeInCents: 70,
      totalAmountInCents: 3120,
    });
  });

  it('generates unique, dated references', () => {
    const date = new Date('2026-12-16T12:00:00Z');
    const a = generateReference(date);
    expect(a).toMatch(/^TS-20261216-[0-9a-f]{12}$/);
    expect(generateReference(date)).not.toBe(a);
    expect(generateReference()).toMatch(/^TS-\d{8}-/);
  });

  it('knows which statuses are final', () => {
    expect(isFinalStatus('PENDING')).toBe(false);
    for (const s of ['APPROVED', 'DECLINED', 'VOIDED', 'ERROR'] as const) {
      expect(isFinalStatus(s)).toBe(true);
    }
  });

  it('masks customer contact data', () => {
    expect(maskEmail('pedro.perez@mail.com')).toBe('p***@mail.com');
    expect(maskEmail('broken')).toBe('***');
    expect(maskPhone('+573001234567')).toBe('*********4567');
    expect(maskPhone('12')).toBe('12');
  });
});
