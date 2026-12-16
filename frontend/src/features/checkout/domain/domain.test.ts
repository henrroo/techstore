import type { CardForm, CustomerForm, DeliveryForm } from '../checkout.types';
import {
  detectBrand,
  formatCardNumber,
  formatExpiry,
  lastFour,
  onlyDigits,
  parseExpiry,
  passesLuhn,
  validateCard,
} from './card';
import { hasErrors, normalizePhone, validateCustomer, validateDelivery } from './delivery';

const NOW = new Date('2026-12-16T12:00:00Z');
const validCard: CardForm = {
  number: '4242 4242 4242 4242',
  holder: 'PEDRO PEREZ',
  expiry: '12/29',
  cvc: '123',
};

describe('card domain', () => {
  it('keeps only digits', () => {
    expect(onlyDigits('4242-42 a')).toBe('424242');
  });

  it.each([
    ['4242424242424242', 'VISA'],
    ['5555555555554444', 'MASTERCARD'],
    ['2221000000000009', 'MASTERCARD'],
    ['2720990000000000', 'MASTERCARD'],
    ['2721000000000000', null],
    ['378282246310005', null],
    ['', null],
  ])('detects the brand of %s', (number, brand) => {
    expect(detectBrand(number)).toBe(brand);
  });

  it('runs the Luhn check', () => {
    expect(passesLuhn('4242424242424242')).toBe(true);
    expect(passesLuhn('4242424242424241')).toBe(false);
    expect(passesLuhn('')).toBe(false);
  });

  it('formats number and expiry while typing', () => {
    expect(formatCardNumber('42424242424242429999')).toBe('4242 4242 4242 4242');
    expect(formatExpiry('1')).toBe('1');
    expect(formatExpiry('12')).toBe('12');
    expect(formatExpiry('1229')).toBe('12/29');
    expect(formatExpiry('12/299')).toBe('12/29');
  });

  it('parses expiry dates', () => {
    expect(parseExpiry('12/29')).toEqual({ month: '12', year: '29' });
    expect(parseExpiry('13/29')).toBeNull();
    expect(parseExpiry('00/29')).toBeNull();
    expect(parseExpiry('1229')).toBeNull();
  });

  it('accepts a valid card', () => {
    expect(validateCard(validCard, NOW)).toEqual({});
    expect(validateCard({ ...validCard, number: '5555555555554444' }, NOW)).toEqual({});
  });

  it('flags each invalid field', () => {
    const errors = validateCard({ number: '4242', holder: 'P1', expiry: '1', cvc: '1' }, NOW);
    expect(Object.keys(errors).sort()).toEqual(['cvc', 'expiry', 'holder', 'number']);
  });

  it('rejects failing Luhn and unsupported brands', () => {
    expect(validateCard({ ...validCard, number: '4242424242424241' }, NOW).number).toBeDefined();
    expect(validateCard({ ...validCard, number: '6011111111111117' }, NOW).number).toMatch(
      /visa|mastercard/i,
    );
  });

  it('rejects expired and too-distant dates, accepting the current month', () => {
    expect(validateCard({ ...validCard, expiry: '11/26' }, NOW).expiry).toMatch(/expired/i);
    expect(validateCard({ ...validCard, expiry: '12/26' }, NOW).expiry).toBeUndefined();
    expect(validateCard({ ...validCard, expiry: '12/60' }, NOW).expiry).toBeDefined();
  });

  it('extracts the last four digits', () => {
    expect(lastFour('4242 4242 4242 1234')).toBe('1234');
  });

  it('uses the current date by default', () => {
    expect(validateCard({ ...validCard, expiry: '01/20' }).expiry).toBeDefined();
  });
});

describe('delivery domain', () => {
  const customer: CustomerForm = {
    fullName: 'Pedro Perez',
    email: 'pedro@example.com',
    phoneNumber: '300 123 4567',
  };
  const delivery: DeliveryForm = {
    addressLine1: 'Calle 10 # 43-12',
    addressLine2: '',
    city: 'Medellín',
    region: 'Antioquia',
    postalCode: '',
  };

  it('normalizes Colombian mobile numbers', () => {
    expect(normalizePhone('300 123 4567')).toBe('+573001234567');
    expect(normalizePhone('+57 300 123 4567')).toBe('+573001234567');
    expect(normalizePhone('573001234567')).toBe('+573001234567');
  });

  it('validates the customer', () => {
    expect(validateCustomer(customer)).toEqual({});
    const errors = validateCustomer({ fullName: 'P', email: 'nope', phoneNumber: '123' });
    expect(Object.keys(errors).sort()).toEqual(['email', 'fullName', 'phoneNumber']);
  });

  it('validates the delivery address', () => {
    expect(validateDelivery(delivery)).toEqual({});
    expect(validateDelivery({ ...delivery, postalCode: '050021' })).toEqual({});
    const errors = validateDelivery({
      addressLine1: 'x',
      addressLine2: 'y'.repeat(201),
      city: '',
      region: 'Atlantis',
      postalCode: '12',
    });
    expect(Object.keys(errors).sort()).toEqual([
      'addressLine1',
      'addressLine2',
      'city',
      'postalCode',
      'region',
    ]);
  });

  it('tells whether there are errors', () => {
    expect(hasErrors({})).toBe(false);
    expect(hasErrors({ a: 'x' })).toBe(true);
  });
});
