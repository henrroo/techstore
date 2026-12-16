import { useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { Button } from '../../../shared/components/Button';
import { formatCop } from '../../../shared/utils/format';
import { fetchProducts } from '../../products/productsSlice';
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

interface PaymentResultProps {
  transaction: Transaction;
  productName?: string;
}

/** Step 4: final status of the transaction. */
export function PaymentResult({ transaction, productName }: PaymentResultProps) {
  const dispatch = useAppDispatch();
  const activity = useAppSelector((state) => state.checkout.activity);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const copy = COPY[transaction.status];

  useEffect(() => {
    headingRef.current?.focus();
  }, [transaction.status]);

  const backToStore = () => {
    dispatch(checkoutFinished());
    void dispatch(fetchProducts()); // step 5: product page with the stock updated
  };

  return (
    <main className={styles.page}>
      <section className={`${styles.card} ${styles[copy.tone]}`} aria-live="polite">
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
          {productName && (
            <div>
              <dt>Product</dt>
              <dd>
                {productName} × {transaction.quantity}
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
      </section>
    </main>
  );
}
