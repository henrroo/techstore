import type { CSSProperties } from 'react';
import { Button } from '../../../shared/components/Button';
import { formatCop } from '../../../shared/utils/format';
import { CATEGORY_LABELS } from '../catalog';
import type { Product } from '../products.types';
import styles from './ProductCard.module.scss';
import { ProductGallery } from './ProductGallery';

interface ProductCardProps {
  product: Product;
  onBuy: (product: Product) => void;
  /** Position in the grid, used to stagger the entrance animation and prioritise images. */
  index?: number;
}

const LOW_STOCK = 3;

export function ProductCard({ product, onBuy, index = 0 }: ProductCardProps) {
  const soldOut = product.stock === 0;
  const lowStock = !soldOut && product.stock <= LOW_STOCK;
  const stockClass = soldOut ? styles.stockOut : lowStock ? styles.stockLow : styles.stock;
  const images = product.images?.length ? product.images : [product.imageUrl];

  return (
    <article
      className={soldOut ? `${styles.card} ${styles.soldOut}` : styles.card}
      aria-labelledby={`product-${product.id}`}
      style={{ '--stagger': Math.min(index, 8) } as CSSProperties}
    >
      <div className={styles.media}>
        <ProductGallery name={product.name} images={images} priority={index < 3} />
        <span className={styles.category}>{CATEGORY_LABELS[product.category] ?? product.category}</span>
      </div>

      <div className={styles.body}>
        <h2 id={`product-${product.id}`} className={styles.name}>
          {product.name}
        </h2>
        <p className={styles.description}>{product.description}</p>

        {product.highlights?.length > 0 && (
          <ul className={styles.highlights} aria-label="Highlights">
            {product.highlights.map((highlight) => (
              <li key={highlight}>{highlight}</li>
            ))}
          </ul>
        )}

        <div className={styles.footer}>
          <span className={styles.price}>{formatCop(product.priceInCents)}</span>
          <span className={stockClass}>{soldOut ? 'Sold out' : `${product.stock} in stock`}</span>
        </div>

        <Button
          block
          disabled={soldOut}
          onClick={() => onBuy(product)}
          aria-label={`Pay with credit card: ${product.name}`}
        >
          <svg className={styles.cardIcon} viewBox="0 0 24 24" aria-hidden="true">
            <rect x="2.5" y="5" width="19" height="14" rx="2" />
            <path d="M2.5 10h19" />
          </svg>
          Pay with credit card
        </Button>
      </div>
    </article>
  );
}
