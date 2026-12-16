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
      <header className={styles.hero}>
        <span className={styles.orbA} aria-hidden="true" />
        <span className={styles.orbB} aria-hidden="true" />
        <div className={styles.heroInner}>
          <h1 className={styles.title}>TechStore</h1>
          <p className={styles.subtitle}>Gadgets delivered to your door</p>
          <ul className={styles.perks} aria-label="Why shop with us">
            <li>Secure card payments</li>
            <li>Delivery across Colombia</li>
            <li>Up to 36 installments</li>
          </ul>
          <div className={styles.progress}>
            <p className={styles.step}>Step 1 of 4 · Choose a product</p>
            <ol className={styles.bars} aria-hidden="true">
              {[1, 2, 3, 4].map((n) => (
                <li key={n} className={n === 1 ? styles.barActive : undefined} />
              ))}
            </ol>
          </div>
        </div>
      </header>

      {status === 'loading' && items.length === 0 && (
        <>
          <p role="status" className={styles.srOnly}>
            Loading products…
          </p>
          <section className={styles.grid} aria-hidden="true">
            {[0, 1, 2].map((n) => (
              <div key={n} className={styles.skeleton}>
                <div className={styles.skeletonMedia} />
                <div className={styles.skeletonLine} />
                <div className={styles.skeletonLineShort} />
                <div className={styles.skeletonButton} />
              </div>
            ))}
          </section>
        </>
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
          {items.map((product, index) => (
            <ProductCard
              key={product.id}
              index={index}
              product={product}
              onBuy={(p) => dispatch(checkoutStarted(p.id))}
            />
          ))}
        </section>
      )}
    </main>
  );
}
