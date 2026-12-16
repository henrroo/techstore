import { CardBrandLogo } from '../../../shared/components/CardBrandLogo';
import type { CardBrand, CardForm } from '../checkout.types';
import { onlyDigits } from '../domain/card';
import styles from './CardPreview.module.scss';

interface CardPreviewProps {
  card: CardForm;
  brand: CardBrand | null;
  /** Show the back (while the CVC is being typed). */
  flipped: boolean;
}

/** Live, decorative rendering of the card being typed. The CVC is never shown in clear. */
export function CardPreview({ card, brand, flipped }: CardPreviewProps) {
  const digits = onlyDigits(card.number).padEnd(16, '•');
  const groups = digits.match(/.{1,4}/g) ?? [];
  const tone = brand === 'VISA' ? styles.visa : brand === 'MASTERCARD' ? styles.mastercard : '';

  return (
    <div className={styles.scene} aria-hidden="true">
      <div className={`${styles.card} ${flipped ? styles.flipped : ''}`}>
        <div className={`${styles.face} ${styles.front} ${tone}`}>
          <div className={styles.top}>
            <span className={styles.chip} />
            <span className={styles.brand}>{brand && <CardBrandLogo key={brand} brand={brand} size={52} />}</span>
          </div>
          <p className={styles.number}>
            {groups.map((group, i) => (
              <span key={i}>{group}</span>
            ))}
          </p>
          <div className={styles.bottom}>
            <div>
              <span className={styles.label}>Card holder</span>
              <span className={styles.value}>{card.holder || 'YOUR NAME'}</span>
            </div>
            <div>
              <span className={styles.label}>Expires</span>
              <span className={styles.value}>{card.expiry || 'MM/YY'}</span>
            </div>
          </div>
        </div>
        <div className={`${styles.face} ${styles.back} ${tone}`}>
          <span className={styles.stripe} />
          <div className={styles.cvcRow}>
            <span className={styles.signature} />
            <span className={styles.cvc}>{'•'.repeat(card.cvc.length) || 'CVC'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
