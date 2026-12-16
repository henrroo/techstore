import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { srcSetFor } from '../../shared/utils/images';
import { checkoutStarted } from '../checkout/checkoutSlice';
import { filtersCleared, selectHasActiveFilters, selectVisibleProducts } from './catalogSlice';
import { CatalogToolbar } from './components/CatalogToolbar';
import { ProductCard } from './components/ProductCard';
import { StoreTopBar } from './components/StoreTopBar';
import { fetchProducts } from './productsSlice';
import styles from './ProductPage.module.scss';

const PERKS = ['Secure card payments', 'Delivery across Colombia', 'Up to 36 installments'];

/** Step 1 (and 5): the catalog with search, filters and the stock of every product. */
export function ProductPage() {
  const dispatch = useAppDispatch();
  const { items, status, error } = useAppSelector((state) => state.products);
  const visible = useAppSelector(selectVisibleProducts);
  const filtered = useAppSelector(selectHasActiveFilters);
  const showcase = items.filter((p) => p.stock > 0).slice(0, 3);

  return (
    <>
      <StoreTopBar />
      <main className={styles.page}>
        <section className={styles.hero} aria-labelledby="hero-title">
          <span className={styles.orbA} aria-hidden="true" />
          <span className={styles.orbB} aria-hidden="true" />
          <div className={styles.heroText}>
            <p className={styles.eyebrow}>New season · Free returns for 30 days</p>
            <h1 id="hero-title" className={styles.title}>
              Gadgets you’ll love, <span>delivered to your door</span>
            </h1>
            <ul className={styles.perks} aria-label="Why shop with us">
              {PERKS.map((perk) => (
                <li key={perk}>{perk}</li>
              ))}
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
          {showcase.length === 3 && (
            <div className={styles.collage} aria-hidden="true">
              {showcase.map((product) => (
                <img
                  key={product.id}
                  src={product.imageUrl}
                  srcSet={srcSetFor(product.imageUrl)}
                  sizes="220px"
                  alt=""
                  width={1200}
                  height={900}
                  decoding="async"
                />
              ))}
            </div>
          )}
        </section>

        {status === 'loading' && items.length === 0 && (
          <>
            <p role="status" className={styles.srOnly}>
              Loading products…
            </p>
            <div className={styles.grid} aria-hidden="true">
              {[0, 1, 2].map((n) => (
                <div key={n} className={styles.skeleton}>
                  <div className={styles.skeletonMedia} />
                  <div className={styles.skeletonLine} />
                  <div className={styles.skeletonLineShort} />
                  <div className={styles.skeletonButton} />
                </div>
              ))}
            </div>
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
          <>
            <CatalogToolbar resultCount={visible.length} />
            {visible.length > 0 ? (
              <section className={styles.grid} aria-label="Products">
                {visible.map((product, index) => (
                  <ProductCard
                    key={product.id}
                    index={index}
                    product={product}
                    onBuy={(p) => dispatch(checkoutStarted(p.id))}
                  />
                ))}
              </section>
            ) : (
              <div className={styles.empty}>
                <svg viewBox="0 0 64 64" aria-hidden="true">
                  <circle cx="28" cy="28" r="17" />
                  <path d="M41 41l12 12M21 28h14" />
                </svg>
                <h2>No products match</h2>
                <p>Try another search term or category.</p>
                {filtered && (
                  <button type="button" className={styles.retry} onClick={() => dispatch(filtersCleared())}>
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </main>

      <footer className={styles.siteFooter}>
        <div>
          <p className={styles.footerBrand}>TechStore</p>
          <p>Demo store: payments run in the gateway’s sandbox, so no real money moves.</p>
        </div>
        <ul aria-label="Store promises">
          <li>Delivery in 2 to 4 business days</li>
          <li>Card data never touches our servers</li>
          <li>VISA and Mastercard accepted</li>
        </ul>
      </footer>
    </>
  );
}
