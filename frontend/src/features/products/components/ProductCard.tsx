import { useState, type CSSProperties } from 'react';
import { Button } from '../../../shared/components/Button';
import { formatCop } from '../../../shared/utils/format';
import type { Product } from '../products.types';
import styles from './ProductCard.module.scss';

interface ProductCardProps {
  product: Product;
  onBuy: (product: Product) => void;
  /** Position in the grid, used to stagger the entrance animation. */
  index?: number;
}

const LOW_STOCK = 3;

export function ProductCard({ product, onBuy, index = 0 }: ProductCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const soldOut = product.stock === 0;
  const lowStock = !soldOut && product.stock <= LOW_STOCK;
  const stockClass = soldOut ? styles.stockOut : lowStock ? styles.stockLow : styles.stock;

  return (
    <article
      className={styles.card}
      aria-labelledby={`product-${product.id}`}
      style={{ '--stagger': index } as CSSProperties}
    >
      <div className={styles.media}>
        {imageFailed ? (
          <div className={styles.placeholder} aria-hidden="true">
            {product.name.charAt(0)}
          </div>
        ) : (
          <img
            src={product.imageUrl}
            alt={product.name}
            width={480}
            height={360}
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
          />
        )}
      </div>

      <div className={styles.body}>
        <h2 id={`product-${product.id}`} className={styles.name}>
          {product.name}
        </h2>
        <p className={styles.description}>{product.description}</p>

        <div className={styles.footer}>
          <span className={styles.price}>{formatCop(product.priceInCents)}</span>
          <span className={stockClass}>
            {soldOut ? 'Sold out' : `${product.stock} in stock`}
          </span>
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
