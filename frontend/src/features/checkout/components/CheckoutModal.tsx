import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { Button } from '../../../shared/components/Button';
import { CardBrandLogo } from '../../../shared/components/CardBrandLogo';
import { SelectField, TextField } from '../../../shared/components/Field';
import { Modal } from '../../../shared/components/Modal';
import { formatCop } from '../../../shared/utils/format';
import { srcSetFor } from '../../../shared/utils/images';
import type { Product } from '../../products/products.types';
import type { CardForm, CustomerForm, DeliveryForm } from '../checkout.types';
import { checkoutClosed, submitDetails } from '../checkoutSlice';
import { detectBrand, formatCardNumber, formatExpiry, onlyDigits, validateCard } from '../domain/card';
import { hasErrors, REGIONS, validateCustomer, validateDelivery } from '../domain/delivery';
import { CardPreview } from './CardPreview';
import styles from './CheckoutModal.module.scss';

const INSTALLMENTS = [1, 2, 3, 6, 12, 24, 36].map((n) => ({
  value: String(n),
  label: n === 1 ? '1 payment' : `${n} installments`,
}));
const MAX_UNITS = 5;
const emptyCard: CardForm = { number: '', holder: '', expiry: '', cvc: '' };

type Stage = 'card' | 'delivery';

interface CheckoutModalProps {
  product: Product;
}

/** Step 2: credit card, then contact and delivery information, in one modal. */
export function CheckoutModal({ product }: CheckoutModalProps) {
  const dispatch = useAppDispatch();
  const saved = useAppSelector((state) => state.checkout);

  // Raw card data stays in this component's local state only.
  const [card, setCard] = useState<CardForm>(emptyCard);
  const [customer, setCustomer] = useState<CustomerForm>(saved.customer);
  const [delivery, setDelivery] = useState<DeliveryForm>(saved.delivery);
  const [quantity, setQuantity] = useState(Math.min(saved.quantity, Math.max(product.stock, 1)));
  const [installments, setInstallments] = useState(1);
  const [stage, setStage] = useState<Stage>('card');
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState<Record<Stage, boolean>>({ card: false, delivery: false });
  const [cvcFocused, setCvcFocused] = useState(false);
  const stageHeading = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const shownStage = useRef<Stage>('card');

  const cardErrors = validateCard(card);
  const customerErrors = validateCustomer(customer);
  const deliveryErrors = validateDelivery(delivery);
  const cardValid = !hasErrors(cardErrors);
  const show = (key: string, error?: string) => (submitted[stage] || touched[key] ? error : undefined);
  const touch = (key: string) => () => setTouched((t) => ({ ...t, [key]: true }));
  const brand = detectBrand(card.number);
  const maxUnits = Math.min(MAX_UNITS, product.stock);
  const busy = saved.activity === 'tokenizing';

  // Announce and move focus to the new stage (not on first open: the dialog takes focus then).
  useEffect(() => {
    if (shownStage.current === stage) return;
    shownStage.current = stage;
    formRef.current?.scrollIntoView?.({ block: 'start' });
    stageHeading.current?.focus({ preventScroll: true });
  }, [stage]);

  const focusFirstInvalid = (form: HTMLFormElement | null) =>
    requestAnimationFrame(() => form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setSubmitted((s) => ({ ...s, [stage]: true }));

    if (stage === 'card') {
      if (cardValid) setStage('delivery');
      else focusFirstInvalid(form);
      return;
    }
    if (hasErrors(customerErrors) || hasErrors(deliveryErrors)) {
      focusFirstInvalid(form);
      return;
    }
    void dispatch(submitDetails({ card, installments, quantity, customer, delivery }));
  };

  const goToDelivery = () => {
    setSubmitted((s) => ({ ...s, card: true }));
    if (cardValid) setStage('delivery');
  };

  return (
    <Modal title="Pay with credit card" subtitle="Step 2 of 4" wide onClose={() => dispatch(checkoutClosed())}>
      <div className={styles.layout}>
        <aside className={styles.order} aria-label="Your order">
          <img
            className={styles.thumb}
            src={product.imageUrl}
            srcSet={srcSetFor(product.imageUrl)}
            sizes="(min-width: 1024px) 300px, 96px"
            alt=""
            width={1200}
            height={900}
          />
          <div className={styles.orderInfo}>
            <p className={styles.productName}>{product.name}</p>
            <p className={styles.productPrice}>{formatCop(product.priceInCents)} each</p>
          </div>
          <div className={styles.orderRow}>
            <div className={styles.stepper} role="group" aria-label="Quantity">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <output aria-live="polite" aria-label="Units">
                {quantity}
              </output>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(maxUnits, q + 1))}
                disabled={quantity >= maxUnits}
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
            <p className={styles.subtotal}>
              <span>Subtotal</span>
              <strong>{formatCop(product.priceInCents * quantity)}</strong>
            </p>
          </div>
          <p className={styles.orderNote}>Base fee and delivery fee are added in the summary.</p>
        </aside>

        <form ref={formRef} className={styles.form} onSubmit={onSubmit} noValidate>
          <ol className={styles.stages} aria-label="Checkout progress">
            <li>
              <button
                type="button"
                className={stage === 'card' ? styles.stageActive : styles.stageDone}
                aria-current={stage === 'card' ? 'step' : undefined}
                onClick={() => setStage('card')}
              >
                <span className={styles.stageNumber}>{stage === 'card' ? '1' : '✓'}</span>
                Card
              </button>
            </li>
            <li>
              <button
                type="button"
                className={stage === 'delivery' ? styles.stageActive : styles.stage}
                aria-current={stage === 'delivery' ? 'step' : undefined}
                onClick={goToDelivery}
              >
                <span className={styles.stageNumber}>2</span>
                Delivery
              </button>
            </li>
          </ol>

          {stage === 'card' ? (
            <section className={styles.section} key="card" aria-labelledby="stage-card">
              <h3 id="stage-card" ref={stageHeading} tabIndex={-1} className={styles.stageTitle}>
                Card details
              </h3>
              <CardPreview card={card} brand={brand} flipped={cvcFocused} />
              <TextField
                label="Card number"
                inputMode="numeric"
                autoComplete="cc-number"
                placeholder="0000 0000 0000 0000"
                value={card.number}
                onChange={(e) => setCard({ ...card, number: formatCardNumber(e.target.value) })}
                onBlur={touch('number')}
                error={show('number', cardErrors.number)}
                hint="Sandbox: 4242 4242 4242 4242 approves · 4111 1111 1111 1111 declines"
                adornment={<CardBrandLogo key={brand ?? 'none'} brand={brand} size={44} />}
              />
              <TextField
                label="Name on card"
                autoComplete="cc-name"
                placeholder="PEDRO PEREZ"
                value={card.holder}
                onChange={(e) => setCard({ ...card, holder: e.target.value.toUpperCase() })}
                onBlur={touch('holder')}
                error={show('holder', cardErrors.holder)}
              />
              <div className={styles.row}>
                <TextField
                  label="Expiry"
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  placeholder="MM/YY"
                  value={card.expiry}
                  onChange={(e) => setCard({ ...card, expiry: formatExpiry(e.target.value) })}
                  onBlur={touch('expiry')}
                  error={show('expiry', cardErrors.expiry)}
                />
                <TextField
                  label="CVC"
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  placeholder="123"
                  type="password"
                  value={card.cvc}
                  onChange={(e) => setCard({ ...card, cvc: onlyDigits(e.target.value).slice(0, 3) })}
                  onFocus={() => setCvcFocused(true)}
                  onBlur={() => {
                    setCvcFocused(false);
                    touch('cvc')();
                  }}
                  error={show('cvc', cardErrors.cvc)}
                />
              </div>
              <SelectField
                label="Installments"
                options={INSTALLMENTS}
                value={String(installments)}
                onChange={(e) => setInstallments(Number(e.target.value))}
              />
              <p className={styles.secure}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5z" />
                </svg>
                Card details go directly to our payment provider and are never stored by us.
              </p>
            </section>
          ) : (
            <section className={styles.section} key="delivery" aria-labelledby="stage-delivery">
              <h3 id="stage-delivery" ref={stageHeading} tabIndex={-1} className={styles.stageTitle}>
                Contact and delivery
              </h3>
              <fieldset className={styles.group}>
                <legend>Contact</legend>
                <TextField
                  label="Full name"
                  autoComplete="name"
                  value={customer.fullName}
                  onChange={(e) => setCustomer({ ...customer, fullName: e.target.value })}
                  onBlur={touch('fullName')}
                  error={show('fullName', customerErrors.fullName)}
                />
                <div className={styles.row}>
                  <TextField
                    label="Email"
                    type="email"
                    autoComplete="email"
                    value={customer.email}
                    onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                    onBlur={touch('email')}
                    error={show('email', customerErrors.email)}
                  />
                  <TextField
                    label="Mobile"
                    type="tel"
                    autoComplete="tel-national"
                    placeholder="300 123 4567"
                    value={customer.phoneNumber}
                    onChange={(e) => setCustomer({ ...customer, phoneNumber: e.target.value })}
                    onBlur={touch('phoneNumber')}
                    error={show('phoneNumber', customerErrors.phoneNumber)}
                  />
                </div>
              </fieldset>

              <fieldset className={styles.group}>
                <legend>Delivery address</legend>
                <TextField
                  label="Address"
                  autoComplete="address-line1"
                  placeholder="Calle 10 # 43-12"
                  value={delivery.addressLine1}
                  onChange={(e) => setDelivery({ ...delivery, addressLine1: e.target.value })}
                  onBlur={touch('addressLine1')}
                  error={show('addressLine1', deliveryErrors.addressLine1)}
                />
                <TextField
                  label="Apartment, suite (optional)"
                  autoComplete="address-line2"
                  value={delivery.addressLine2}
                  onChange={(e) => setDelivery({ ...delivery, addressLine2: e.target.value })}
                  error={show('addressLine2', deliveryErrors.addressLine2)}
                />
                <div className={styles.row}>
                  <TextField
                    label="City"
                    autoComplete="address-level2"
                    value={delivery.city}
                    onChange={(e) => setDelivery({ ...delivery, city: e.target.value })}
                    onBlur={touch('city')}
                    error={show('city', deliveryErrors.city)}
                  />
                  <SelectField
                    label="Department"
                    placeholder="Choose…"
                    options={REGIONS}
                    value={delivery.region}
                    onChange={(e) => setDelivery({ ...delivery, region: e.target.value })}
                    onBlur={touch('region')}
                    error={show('region', deliveryErrors.region)}
                  />
                </div>
                <TextField
                  label="Postal code (optional)"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  value={delivery.postalCode}
                  onChange={(e) =>
                    setDelivery({ ...delivery, postalCode: onlyDigits(e.target.value).slice(0, 6) })
                  }
                  onBlur={touch('postalCode')}
                  error={show('postalCode', deliveryErrors.postalCode)}
                />
              </fieldset>
              <p className={styles.eta}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7" />
                  <circle cx="7" cy="17.5" r="1.8" />
                  <circle cx="17" cy="17.5" r="1.8" />
                </svg>
                Standard delivery in 2 to 4 business days, anywhere in Colombia.
              </p>
            </section>
          )}

          {saved.error && (
            <p role="alert" className={styles.error}>
              {saved.error}
            </p>
          )}

          <div className={styles.actions}>
            {stage === 'card' ? (
              <Button type="submit" block>
                Continue to delivery
              </Button>
            ) : (
              <>
                <Button variant="ghost" onClick={() => setStage('card')} disabled={busy}>
                  ← Card
                </Button>
                <Button type="submit" block loading={busy}>
                  {busy ? 'Validating card…' : 'Continue to summary'}
                </Button>
              </>
            )}
          </div>
        </form>
      </div>
    </Modal>
  );
}
