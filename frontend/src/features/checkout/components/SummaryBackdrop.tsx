import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { Backdrop } from '../../../shared/components/Backdrop';
import { Button } from '../../../shared/components/Button';
import { CardBrandLogo } from '../../../shared/components/CardBrandLogo';
import { formatCop } from '../../../shared/utils/format';
import type { Product } from '../../products/products.types';
import { backToDetails, payOrder, termsToggled } from '../checkoutSlice';
import styles from './SummaryBackdrop.module.scss';

interface SummaryBackdropProps {
  product: Product;
}

/** Step 3: payment summary (product + base fee + delivery fee) with the pay button. */
export function SummaryBackdrop({ product }: SummaryBackdropProps) {
  const dispatch = useAppDispatch();
  const checkout = useAppSelector((state) => state.checkout);
  const { config, card, delivery, quantity, activity, error } = checkout;

  const productAmount = product.priceInCents * quantity;
  const baseFee = config?.baseFeeInCents ?? 0;
  const deliveryFee = config?.deliveryFeeInCents ?? 0;
  const total = productAmount + baseFee + deliveryFee;
  const busy = activity === 'paying' || activity === 'polling';
  const canPay = Boolean(config && card && checkout.acceptTerms && checkout.acceptPersonalData);

  const backLayer = (
    <div className={styles.back}>
      <Button
        variant="ghost"
        className={styles.edit}
        onClick={() => dispatch(backToDetails())}
        disabled={busy}
      >
        ← Edit details
      </Button>
      <p className={styles.step}>Step 3 of 4</p>
      <p className={styles.backTitle}>{product.name}</p>
    </div>
  );

  const footer = (
    <>
      <p className={styles.live} role="status" aria-live="polite">
        {activity === 'paying' && 'Sending your payment…'}
        {activity === 'polling' && 'Waiting for the bank confirmation…'}
      </p>
      <Button block loading={busy} disabled={!canPay} onClick={() => void dispatch(payOrder())}>
        {busy ? 'Processing payment…' : `Pay ${formatCop(total)}`}
      </Button>
    </>
  );

  return (
    <Backdrop title="Payment summary" backLayer={backLayer} footer={footer}>
      <dl className={styles.lines}>
        <div>
          <dt>
            {product.name} × {quantity}
          </dt>
          <dd>{formatCop(productAmount)}</dd>
        </div>
        <div>
          <dt>Base fee</dt>
          <dd>{config ? formatCop(baseFee) : '…'}</dd>
        </div>
        <div>
          <dt>Delivery fee</dt>
          <dd>{config ? formatCop(deliveryFee) : '…'}</dd>
        </div>
        <div className={styles.total}>
          <dt>Total</dt>
          <dd>{config ? formatCop(total) : '…'}</dd>
        </div>
      </dl>

      {card && (
        <section className={styles.block} aria-label="Payment method">
          <CardBrandLogo brand={card.brand} size={44} />
          <div>
            <p className={styles.blockTitle}>•••• {card.lastFour}</p>
            <p className={styles.muted}>
              {card.holder} · {card.installments === 1 ? '1 payment' : `${card.installments} installments`}
            </p>
          </div>
        </section>
      )}

      <section className={styles.block} aria-label="Delivery address">
        <svg className={styles.pin} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
        <div>
          <p className={styles.blockTitle}>{delivery.addressLine1}</p>
          <p className={styles.muted}>
            {[delivery.addressLine2, delivery.city, delivery.region].filter(Boolean).join(', ')}
          </p>
        </div>
      </section>

      <div className={styles.terms}>
        <label>
          <input
            type="checkbox"
            checked={checkout.acceptTerms}
            disabled={busy}
            onChange={(e) => dispatch(termsToggled({ field: 'acceptTerms', value: e.target.checked }))}
          />
          <span>
            I accept the{' '}
            <a href={config?.terms.endUserPolicyUrl} target="_blank" rel="noopener noreferrer">
              terms and conditions
            </a>
          </span>
        </label>
        <label>
          <input
            type="checkbox"
            checked={checkout.acceptPersonalData}
            disabled={busy}
            onChange={(e) =>
              dispatch(termsToggled({ field: 'acceptPersonalData', value: e.target.checked }))
            }
          />
          <span>
            I authorize the{' '}
            <a href={config?.terms.personalDataAuthUrl} target="_blank" rel="noopener noreferrer">
              processing of my personal data
            </a>
          </span>
        </label>
      </div>

      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </Backdrop>
  );
}
