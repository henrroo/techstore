import { addBusinessDays, deliveryWindow } from './dates';

describe('dates', () => {
  // 2026-12-18 is a Friday.
  const friday = new Date(2026, 11, 18, 10);

  it('skips weekends when adding business days', () => {
    expect(addBusinessDays(friday, 1).getDate()).toBe(21); // Monday
    expect(addBusinessDays(friday, 4).getDate()).toBe(24); // Thursday
  });

  it('formats the delivery window', () => {
    expect(deliveryWindow(friday)).toBe('Tue, Dec 22 – Thu, Dec 24');
  });
});
