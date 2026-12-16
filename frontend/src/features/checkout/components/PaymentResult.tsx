import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { Button } from '../../../shared/components/Button';
import { formatCop } from '../../../shared/utils/format';
import type { Product } from '../../products/products.types';
import { fetchProducts } from '../../products/productsSlice';
import { srcSetFor } from '../../../shared/utils/images';
import type { Transaction, TransactionStatus } from '../checkout.types';
import { checkoutFinished, resumePayment } from '../checkoutSlice';
import styles from './PaymentResult.module.scss';

type Tone = 'success' | 'danger' | 'pending';

const COPY: Record<TransactionStatus, { tone: Tone; title: string; text: string }> = {
  APPROVED: {
    tone: 'success',
    title: 'Payment approved',
    text: 'Your order is confirmed and on its way.',
  },
  DECLINED: {
    tone: 'danger',
    title: 'Payment declined',
    text: 'Your bank declined the payment. No money was charged.',
  },
  VOIDED: { tone: 'danger', title: 'Payment voided', text: 'This payment was voided.' },
  ERROR: {
    tone: 'danger',
    title: 'Payment failed',
    text: 'We could not process the payment. No money was charged.',
  },
  PENDING: {
    tone: 'pending',
    title: 'Payment in process',
    text: 'Your bank has not confirmed the payment yet.',
  },
};

const DELIVERY_COPY = {
  ASSIGNED: 'Your unit is reserved for delivery',
  BACKORDER: 'Paid — we will contact you about availability',
  CANCELLED: 'No delivery for this order',
  PENDING: 'Waiting for the payment',
} as const;

function StatusIcon({ tone }: { tone: Tone }) {
  return (
    <svg className={styles.icon} viewBox="0 0 52 52" aria-hidden="true">
      <circle cx="26" cy="26" r="24" />
      {tone === 'success' && <path d="M15 27l7 7 15-16" />}
      {tone === 'danger' && <path d="M18 18l16 16M34 18L18 34" />}
      {tone === 'pending' && <path d="M26 14v13l8 5" />}
    </svg>
  );
}

/** Seconds before a final result sends the customer back to the catalog (step 5). */
export const REDIRECT_SECONDS = 15;

interface PaymentResultProps {
  transaction: Transaction;
  product?: Product;
}

/** Step 4: final status of the transaction. */
export function PaymentResult({ transaction, product }: PaymentResultProps) {
  const dispatch = useAppDispatch();
  const activity = useAppSelector((state) => state.checkout.activity);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const copy = COPY[transaction.status];

  useEffect(() => {
    headingRef.current?.focus();
  }, [transaction.status]);

  const isFinal = transaction.status !== 'PENDING';
  const [secondsLeft, setSecondsLeft] = useState(REDIRECT_SECONDS);
  const [stay, setStay] = useState(false);
  const autoRedirect = isFinal && !stay;

  const backToStore = useCallback(() => {
    dispatch(checkoutFinished());
    void dispatch(fetchProducts()); // step 5: product page with the stock updated
  }, [dispatch]);

  useEffect(() => {
    if (!autoRedirect) return;
    const timer = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, [autoRedirect]);

  useEffect(() => {
    if (autoRedirect && secondsLeft <= 0) backToStore();
  }, [autoRedirect, secondsLeft, backToStore]);

  return (
    <main className={styles.page}>
      <section className={`${styles.card} ${styles[copy.tone]}`} aria-live="polite">
        {copy.tone === 'success' && (
          <div className={styles.confetti} aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <span key={i} />
            ))}
          </div>
        )}
        <span className={styles.iconWrap}>
          <StatusIcon tone={copy.tone} />
        </span>
        <p className={styles.step}>Step 4 of 4</p>
        <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
          {copy.title}
        </h1>
        <p className={styles.text}>{transaction.statusMessage ?? copy.text}</p>

        <dl className={styles.details}>
          <div>
            <dt>Transaction number</dt>
            <dd className={styles.reference}>{transaction.reference}</dd>
          </div>
          {product && (
            <div>
              <dt>Product</dt>
              <dd className={styles.productCell}>
                <img
                  src={product.imageUrl}
                  srcSet={srcSetFor(product.imageUrl)}
                  sizes="40px"
                  alt=""
                  width={1200}
                  height={900}
                />
                <span>
                  {product.name} × {transaction.quantity}
                </span>
              </dd>
            </div>
          )}
          <div>
            <dt>Total</dt>
            <dd>{formatCop(transaction.amounts.totalAmountInCents)}</dd>
          </div>
          {transaction.payment?.cardLastFour && (
            <div>
              <dt>Card</dt>
              <dd>
                {transaction.payment.cardBrand} •••• {transaction.payment.cardLastFour}
              </dd>
            </div>
          )}
          {transaction.delivery && (
            <div>
              <dt>Delivery</dt>
              <dd>{DELIVERY_COPY[transaction.delivery.status]}</dd>
            </div>
          )}
        </dl>

        <div className={styles.actions}>
          {transaction.status === 'PENDING' && (
            <Button
              variant="secondary"
              block
              loading={activity === 'polling'}
              onClick={() => void dispatch(resumePayment())}
            >
              Check status again
            </Button>
          )}
          <Button block onClick={backToStore}>
            Back to the store
          </Button>
        </div>

        {autoRedirect && (
          <div className={styles.redirect}>
            <p role="timer" aria-live="off">
              Returning to the store in {Math.max(secondsLeft, 0)}s
            </p>
            <span className={styles.redirectBar} style={{ animationDuration: `${REDIRECT_SECONDS}s` }} aria-hidden="true" />
            <button type="button" className={styles.stay} onClick={() => setStay(true)}>
              Stay on this page
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
