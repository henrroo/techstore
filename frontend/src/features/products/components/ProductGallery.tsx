import { useRef, useState, type KeyboardEvent } from 'react';
import { srcSetFor } from '../../../shared/utils/images';
import styles from './ProductGallery.module.scss';

interface ProductGalleryProps {
  name: string;
  images: string[];
  /** Load the cover eagerly (cards visible on first paint). */
  priority?: boolean;
}

const SIZES = '(min-width: 1024px) 360px, (min-width: 480px) 50vw, 100vw';

/** Swipeable photo carousel built on CSS scroll-snap, with arrows and dots. */
export function ProductGallery({ name, images, priority = false }: ProductGalleryProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [failed, setFailed] = useState<ReadonlySet<number>>(new Set());
  const count = images.length;

  const go = (index: number) => {
    const next = (index + count) % count;
    const track = trackRef.current;
    track?.scrollTo?.({ left: next * track.clientWidth });
    setActive(next);
  };

  const onScroll = () => {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    setActive(Math.round(track.scrollLeft / track.clientWidth));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') go(active + 1);
    if (event.key === 'ArrowLeft') go(active - 1);
  };

  return (
    <div className={styles.gallery} role="group" aria-roledescription="carousel" aria-label={`${name} photos`}>
      <div
        ref={trackRef}
        className={styles.track}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
        tabIndex={count > 1 ? 0 : -1}
        aria-label={count > 1 ? 'Use the arrow keys to browse photos' : undefined}
      >
        {images.map((url, index) => (
          <div
            key={url}
            className={styles.slide}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${count}`}
          >
            {failed.has(index) ? (
              <div className={styles.placeholder} aria-hidden="true">
                {name.charAt(0)}
              </div>
            ) : (
              <img
                src={url}
                srcSet={srcSetFor(url)}
                sizes={SIZES}
                alt={index === 0 ? name : `${name}, view ${index + 1}`}
                width={1200}
                height={900}
                loading={priority && index === 0 ? 'eager' : 'lazy'}
                fetchPriority={priority && index === 0 ? 'high' : 'auto'}
                decoding="async"
                onError={() => setFailed((prev) => new Set(prev).add(index))}
              />
            )}
          </div>
        ))}
      </div>

      {count > 1 && (
        <>
          <button type="button" className={`${styles.arrow} ${styles.prev}`} onClick={() => go(active - 1)} aria-label="Previous photo">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
          <button type="button" className={`${styles.arrow} ${styles.next}`} onClick={() => go(active + 1)} aria-label="Next photo">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <div className={styles.dots}>
            {images.map((url, index) => (
              <button
                key={url}
                type="button"
                className={index === active ? styles.dotActive : styles.dot}
                onClick={() => go(index)}
                aria-label={`Show photo ${index + 1}`}
                aria-current={index === active}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
