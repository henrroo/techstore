import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { CATEGORY_LABELS, categoryCounts, SORT_LABELS, type SortOrder } from '../catalog';
import { categoryChanged, inStockOnlyToggled, sortChanged } from '../catalogSlice';
import styles from './CatalogToolbar.module.scss';

interface CatalogToolbarProps {
  resultCount: number;
}

/** Category chips, sort order and the in-stock switch. */
export function CatalogToolbar({ resultCount }: CatalogToolbarProps) {
  const dispatch = useAppDispatch();
  const items = useAppSelector((state) => state.products.items);
  const { category, sort, inStockOnly } = useAppSelector((state) => state.catalog);
  const chips = [{ category: 'all' as const, count: items.length }, ...categoryCounts(items)];

  return (
    <div className={styles.toolbar}>
      <div className={styles.chips} role="group" aria-label="Categories">
        {chips.map((chip) => (
          <button
            key={chip.category}
            type="button"
            className={chip.category === category ? styles.chipActive : styles.chip}
            aria-pressed={chip.category === category}
            onClick={() => dispatch(categoryChanged(chip.category))}
          >
            {chip.category === 'all' ? 'All' : CATEGORY_LABELS[chip.category]}
            <span className={styles.count}>{chip.count}</span>
          </button>
        ))}
      </div>

      <div className={styles.controls}>
        <p className={styles.results} role="status">
          {resultCount === 1 ? '1 product' : `${resultCount} products`}
        </p>

        <label className={styles.toggle}>
          <input type="checkbox" role="switch" checked={inStockOnly} onChange={() => dispatch(inStockOnlyToggled())} />
          <span className={styles.track} aria-hidden="true" />
          In stock only
        </label>

        <label className={styles.sort}>
          <span>Sort</span>
          <select value={sort} onChange={(e) => dispatch(sortChanged(e.target.value as SortOrder))}>
            {(Object.keys(SORT_LABELS) as SortOrder[]).map((key) => (
              <option key={key} value={key}>
                {SORT_LABELS[key]}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
