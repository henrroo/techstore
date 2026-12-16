import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import styles from './Backdrop.module.scss';
import { useLockBodyScroll } from './useLockBodyScroll';

interface BackdropProps {
  /** Content of the back layer (context the user came from). */
  backLayer: ReactNode;
  title: string;
  children: ReactNode;
  /** Sticky footer of the front layer (primary action). */
  footer?: ReactNode;
}

/**
 * Material "backdrop" component: a back layer with context and a front layer that
 * slides up over it holding the main content.
 */
export function Backdrop({ backLayer, title, children, footer }: BackdropProps) {
  const titleId = useId();
  const frontRef = useRef<HTMLElement>(null);
  useLockBodyScroll();

  useEffect(() => {
    frontRef.current?.focus();
  }, []);

  return createPortal(
    <div className={styles.backdrop}>
      <div className={styles.back}>{backLayer}</div>
      <section
        ref={frontRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={styles.front}
      >
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <div className={styles.content}>{children}</div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </section>
    </div>,
    document.body,
  );
}
