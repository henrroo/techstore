const copFormatter = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

/** Formats an amount in COP cents as a human price, e.g. 34990000 -> "$ 349.900". */
export const formatCop = (amountInCents: number): string =>
  copFormatter.format(Math.round(amountInCents / 100));
