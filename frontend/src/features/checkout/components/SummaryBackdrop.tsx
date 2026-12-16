import { useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { Backdrop } from '../../../shared/components/Backdrop';
import { Button } from '../../../shared/components/Button';
import { CardBrandLogo } from '../../../shared/components/CardBrandLogo';
import { deliveryWindow } from '../../../shared/utils/dates';
import { formatCop } from '../../../shared/utils/format';
import { srcSetFor } from '../../../shared/utils/images';
import type { Product } from '../../products/products.types';
import { backToDetails, payOrder, termsToggled } from '../checkoutSlice';
import styles from './SummaryBackdrop.module.scss';

interface SummaryBackdropProps {
  product: Product;
}

/** Step 3: payment summary (product amount + base fee + delivery fee) with the pay button. */
export function SummaryBackdrop({ product }: SummaryBackdropProps) {
  const dispatch = useAppDispatch();
  const checkout = useAppSelector((state) => state.checkout);
  const { config, card, customer, delivery, quantity, activity, error } = checkout;
  const [arrival] = useState(() => deliveryWindow(new Date()));

  const productAmount = product.priceInCents * quantity;
  const baseFee = config?.baseFeeInCents ?? 0;
  const deliveryFee = config?.deliveryFeeInCents ?? 0;
  const total = productAmount + baseFee + deliveryFee;
  const busy = activity === 'paying' || activity === 'polling';
  const canPay = Boolean(config && card && checkout.acceptTerms && checkout.acceptPersonalData);
  const money = (cents: number) => (config ? formatCop(cents) : '…');

  const backLayer = (
    <div className={styles.back}>
      <div className={styles.backTop}>
        <Button variant="ghost" className={styles.edit} onClick={() => dispatch(backToDetails())} disabled={busy}>
          ← Edit details
        </Button>
        <p className={styles.step}>Step 3 of 4</p>
      </div>
      <div className={styles.backProduct}>
        <img
          src={product.imageUrl}
          srcSet={srcSetFor(product.imageUrl)}
          sizes="64px"
          alt=""
          width={1200}
          height={900}
        />
        <div>
          <p className={styles.backTitle}>{product.name}</p>
          <p className={styles.backMeta}>
            {quantity} × {formatCop(product.priceInCents)}
          </p>
        </div>
      </div>
    </div>
  );

  const footer = (
    <>
      <p className={styles.live} role="status" aria-live="polite">
        {activity === 'paying' && 'Sending your payment…'}
        {activity === 'polling' && 'Waiting for the bank confirmation…'}
      </p>
      <div className={styles.payBar}>
        <div className={styles.payTotal}>
          <span>Total</span>
          <strong>{money(total)}</strong>
        </div>
        <Button block loading={busy} disabled={!canPay} onClick={() => void dispatch(payOrder())}>
          {!busy && (
            <svg className={styles.lock} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5z" />
            </svg>
          )}
          {busy ? 'Processing payment…' : `Pay ${formatCop(total)}`}
        </Button>
      </div>
      {!canPay && !busy && <p className={styles.hint}>Accept both checkboxes to enable the payment.</p>}
    </>
  );

  return (
    <Backdrop title="Payment summary" backLayer={backLayer} footer={footer}>
      <section className={styles.receipt} aria-label="Amounts">
        <dl className={styles.lines}>
          <div>
            <dt>
              Product amount
              <small>
                {product.name} × {quantity}
              </small>
            </dt>
            <dd>{formatCop(productAmount)}</dd>
          </div>
          <div>
            <dt>
              Base fee
              <small>Always applied to every order</small>
            </dt>
            <dd>{money(baseFee)}</dd>
          </div>
          <div>
            <dt>
              Delivery fee
              <small>Flat rate{delivery.city ? ` to ${delivery.city}` : ''}</small>
            </dt>
            <dd>{money(deliveryFee)}</dd>
          </div>
          <div className={styles.total}>
            <dt>Total</dt>
            <dd>{money(total)}</dd>
          </div>
        </dl>
      </section>

      <div className={styles.blocks}>
        {card && (
          <section className={styles.block} aria-labelledby="summary-card">
            <h3 id="summary-card" className={styles.blockLabel}>
              Paying with
            </h3>
            <div className={styles.blockRow}>
              <CardBrandLogo brand={card.brand} size={44} />
              <div>
                <p className={styles.blockTitle}>•••• {card.lastFour}</p>
                <p className={styles.muted}>
                  {card.holder} · {card.installments === 1 ? '1 payment' : `${card.installments} installments`}
                </p>
              </div>
            </div>
          </section>
        )}

        <section className={styles.block} aria-labelledby="summary-delivery">
          <h3 id="summary-delivery" className={styles.blockLabel}>
            Deliver to
          </h3>
          <div className={styles.blockRow}>
            <svg className={styles.pin} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            <div>
              <p className={styles.blockTitle}>{customer.fullName || delivery.addressLine1}</p>
              <p className={styles.muted}>
                {[delivery.addressLine1, delivery.addressLine2].filter(Boolean).join(', ')}
              </p>
              <p className={styles.muted}>{[delivery.city, delivery.region].filter(Boolean).join(', ')}</p>
              {customer.phoneNumber && <p className={styles.muted}>{customer.phoneNumber}</p>}
            </div>
          </div>
        </section>
      </div>

      <p className={styles.arrival}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" />
          <circle cx="7" cy="17.5" r="1.8" />
          <circle cx="17" cy="17.5" r="1.8" />
        </svg>
        <span>
          Estimated arrival <strong>{arrival}</strong>
        </span>
      </p>

      <div className={styles.terms}>
        <label>
          <input
            type="checkbox"
            checked={checkout.acceptTerms}
            disabled={busy}
            onChange={(e) => dispatch(termsToggled({ field: 'acceptTerms', value: e.target.checked }))}
          />
          <span className={styles.box} aria-hidden="true" />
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
            onChange={(e) => dispatch(termsToggled({ field: 'acceptPersonalData', value: e.target.checked }))}
          />
          <span className={styles.box} aria-hidden="true" />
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
