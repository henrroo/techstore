import type { CardBrand, CardForm, FieldErrors } from '../checkout.types';

export const onlyDigits = (value: string): string => value.replace(/\D/g, '');

/** VISA: 4… · Mastercard: 51–55… or 2221–2720… */
export function detectBrand(number: string): CardBrand | null {
  const digits = onlyDigits(number);
  if (/^4/.test(digits)) return 'VISA';
  const two = Number(digits.slice(0, 2));
  const four = Number(digits.slice(0, 4));
  if ((two >= 51 && two <= 55) || (digits.length >= 4 && four >= 2221 && four <= 2720)) {
    return 'MASTERCARD';
  }
  return null;
}

/** Luhn checksum used by every card network. */
export function passesLuhn(number: string): boolean {
  const digits = onlyDigits(number);
  if (digits.length === 0) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let digit = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

/** "4242424242424242" -> "4242 4242 4242 4242" (max 16 digits). */
export const formatCardNumber = (value: string): string =>
  onlyDigits(value)
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ');

/** "082" -> "08/2", "0828" -> "08/28". */
export function formatExpiry(value: string): string {
  const digits = onlyDigits(value).slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function parseExpiry(expiry: string): { month: string; year: string } | null {
  const match = /^(\d{2})\/(\d{2})$/.exec(expiry);
  if (!match) return null;
  const month = Number(match[1]);
  return month >= 1 && month <= 12 ? { month: match[1], year: match[2] } : null;
}

function isExpired(month: number, year2: number, now: Date): boolean {
  const year = 2000 + year2;
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return year < currentYear || (year === currentYear && month < currentMonth);
}

export function validateCard(card: CardForm, now: Date = new Date()): FieldErrors<CardForm> {
  const errors: FieldErrors<CardForm> = {};
  const digits = onlyDigits(card.number);

  if (digits.length !== 16 || !passesLuhn(digits)) {
    errors.number = 'Enter a valid card number';
  } else if (!detectBrand(digits)) {
    errors.number = 'Only VISA and Mastercard are accepted';
  }

  if (!/^[A-Za-zÀ-ÿ' ]{5,60}$/.test(card.holder.trim())) {
    errors.holder = 'Enter the name as it appears on the card';
  }

  const expiry = parseExpiry(card.expiry);
  if (!expiry) {
    errors.expiry = 'Use MM/YY';
  } else if (isExpired(Number(expiry.month), Number(expiry.year), now)) {
    errors.expiry = 'This card has expired';
  } else if (Number(expiry.year) + 2000 > now.getFullYear() + 20) {
    errors.expiry = 'Enter a valid expiry date';
  }

  if (!/^\d{3}$/.test(card.cvc)) {
    errors.cvc = 'CVC must have 3 digits';
  }
  return errors;
}

export const lastFour = (number: string): string => onlyDigits(number).slice(-4);
