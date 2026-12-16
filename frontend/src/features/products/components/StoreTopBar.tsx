import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { queryChanged } from '../catalogSlice';
import styles from './StoreTopBar.module.scss';

/** Sticky app bar: brand, catalog search and a trust badge. */
export function StoreTopBar() {
  const dispatch = useAppDispatch();
  const query = useAppSelector((state) => state.catalog.query);

  return (
    <header className={styles.bar}>
      <div className={styles.inner}>
        <a className={styles.brand} href="/" aria-label="TechStore home">
          <span className={styles.logo} aria-hidden="true">
            <svg viewBox="0 0 32 32">
              <rect width="32" height="32" rx="9" />
              <path d="M9 11h14M16 11v12" />
              <circle cx="23" cy="22" r="2.2" />
            </svg>
          </span>
          <span className={styles.name}>TechStore</span>
        </a>

        <search className={styles.search}>
          <label htmlFor="catalog-search" className={styles.srOnly}>
            Search products
          </label>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <input
            id="catalog-search"
            type="search"
            placeholder="Search headphones, cameras, keyboards…"
            autoComplete="off"
            enterKeyHint="search"
            value={query}
            onChange={(e) => dispatch(queryChanged(e.target.value))}
          />
          {query && (
            <button type="button" className={styles.clear} onClick={() => dispatch(queryChanged(''))} aria-label="Clear search">
              ×
            </button>
          )}
        </search>

        <p className={styles.secure}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6z" />
            <path d="M9 12l2 2 4-4" />
          </svg>
          Secure checkout
        </p>
      </div>
    </header>
  );
}
