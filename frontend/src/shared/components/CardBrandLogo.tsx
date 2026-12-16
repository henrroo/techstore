import type { CardBrand } from '../../features/checkout/checkout.types';

interface CardBrandLogoProps {
  brand: CardBrand | null;
  size?: number;
}

/** Lightweight inline logos (no network request, render instantly). */
export function CardBrandLogo({ brand, size = 40 }: CardBrandLogoProps) {
  const height = Math.round(size * 0.625);
  if (brand === 'VISA') {
    return (
      <svg width={size} height={height} viewBox="0 0 48 30" role="img" aria-label="VISA">
        <rect width="48" height="30" rx="4" fill="#1a1f71" />
        <text
          x="24"
          y="20"
          textAnchor="middle"
          fill="#fff"
          fontFamily="Arial, sans-serif"
          fontSize="13"
          fontStyle="italic"
          fontWeight="900"
        >
          VISA
        </text>
      </svg>
    );
  }
  if (brand === 'MASTERCARD') {
    return (
      <svg width={size} height={height} viewBox="0 0 48 30" role="img" aria-label="Mastercard">
        <rect width="48" height="30" rx="4" fill="#111" />
        <circle cx="19" cy="15" r="9" fill="#eb001b" />
        <circle cx="29" cy="15" r="9" fill="#f79e1b" />
        <path d="M24 7.4a9 9 0 0 1 0 15.2 9 9 0 0 1 0-15.2z" fill="#ff5f00" />
      </svg>
    );
  }
  return (
    <svg width={size} height={height} viewBox="0 0 48 30" aria-hidden="true">
      <rect x="1" y="1" width="46" height="28" rx="4" fill="none" stroke="#c9ccd6" strokeWidth="1.5" />
      <rect x="1" y="8" width="46" height="5" fill="#c9ccd6" />
    </svg>
  );
}
