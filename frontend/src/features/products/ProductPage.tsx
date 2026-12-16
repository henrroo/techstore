import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { ProductCard } from './components/ProductCard';
import { fetchProducts } from './productsSlice';
import styles from './ProductPage.module.scss';

export function ProductPage() {
  const dispatch = useAppDispatch();
  const { items, status, error } = useAppSelector((state) => state.products);

  useEffect(() => {
    if (status === 'idle') void dispatch(fetchProducts());
  }, [dispatch, status]);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>TechStore</h1>
        <p className={styles.subtitle}>Gadgets delivered to your door</p>
      </header>

      {status === 'loading' && (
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

      {status === 'succeeded' && (
        <section className={styles.grid} aria-label="Products">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </section>
      )}
    </main>
  );
}
