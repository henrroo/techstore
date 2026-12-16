import { useEffect, useRef } from 'react';
import { useAppDispatch, useAppSelector } from './app/hooks';
import { CheckoutModal } from './features/checkout/components/CheckoutModal';
import { PaymentResult } from './features/checkout/components/PaymentResult';
import { SummaryBackdrop } from './features/checkout/components/SummaryBackdrop';
import {
  checkoutClosed,
  fetchCheckoutConfig,
  resumePayment,
} from './features/checkout/checkoutSlice';
import { ProductPage } from './features/products/ProductPage';
import { fetchProducts } from './features/products/productsSlice';

/**
 * Orchestrates the 5-step flow from the (persisted) checkout state:
 * Product -> Card/Delivery modal -> Summary backdrop -> Final status -> Product.
 */
export default function App() {
  const dispatch = useAppDispatch();
  const { step, productId, transaction, config } = useAppSelector((state) => state.checkout);
  const products = useAppSelector((state) => state.products);
  const product = products.items.find((p) => p.id === productId);
  const resumed = useRef(false);

  useEffect(() => {
    if (products.status === 'idle') void dispatch(fetchProducts());
  }, [dispatch, products.status]);

  useEffect(() => {
    if (step !== 'PRODUCT' && !config) void dispatch(fetchCheckoutConfig());
  }, [dispatch, step, config]);

  // Recover a payment that was in flight when the page was refreshed.
  useEffect(() => {
    if (resumed.current) return;
    resumed.current = true;
    if (transaction?.status === 'PENDING' && transaction.payment) void dispatch(resumePayment());
  }, [dispatch, transaction]);

  // The product chosen before a refresh no longer exists: go back to the catalog.
  useEffect(() => {
    if ((step === 'DETAILS' || step === 'SUMMARY') && products.status === 'succeeded' && !product) {
      dispatch(checkoutClosed());
    }
  }, [dispatch, step, products.status, product]);

  if (step === 'RESULT' && transaction) {
    return <PaymentResult transaction={transaction} productName={product?.name} />;
  }

  return (
    <>
      <ProductPage />
      {step === 'DETAILS' && product && <CheckoutModal product={product} />}
      {step === 'SUMMARY' && product && <SummaryBackdrop product={product} />}
    </>
  );
}
