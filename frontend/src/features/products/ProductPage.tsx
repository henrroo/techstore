import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { checkoutStarted } from '../checkout/checkoutSlice';
import { ProductCard } from './components/ProductCard';
import { fetchProducts } from './productsSlice';
import styles from './ProductPage.module.scss';

export function ProductPage() {
  const dispatch = useAppDispatch();
  const { items, status, error } = useAppSelector((state) => state.products);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>TechStore</h1>
        <p className={styles.subtitle}>Gadgets delivered to your door</p>
        <p className={styles.step}>Step 1 of 4 · Choose a product</p>
      </header>

      {status === 'loading' && items.length === 0 && (
        <p role="status" className={styles.feedback}>
          Loading products…
        </p>
      )}

      {status === 'failed' && (
        <div role="alert" className={styles.feedback}>
          <p>{error}</p>
          <button type="button" className={styles.retry} onClick={() => void dispatch(fetchProducts())}>
            Try again
          </button>
        </div>
      )}

      {items.length > 0 && (
        <section className={styles.grid} aria-label="Products">
          {items.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onBuy={(p) => dispatch(checkoutStarted(p.id))}
            />
          ))}
        </section>
      )}
    </main>
  );
}
