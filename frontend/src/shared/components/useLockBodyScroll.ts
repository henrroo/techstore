import { useEffect } from 'react';

/** Prevents the page behind an overlay from scrolling (important on mobile). */
export function useLockBodyScroll(): void {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
}
