'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

type RevealProps = {
  children: ReactNode;
  className?: string;
  /** Extra wait before the rise starts, in ms. */
  delay?: number;
};

// Raises content into view as it scrolls in. Content is visible by default and
// only hidden once JS confirms it is still below the fold, so nothing can end
// up stuck out of sight.
export function Reveal({ children, className, delay = 0 }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    // Start the rise just before the element enters, so it is seen arriving.
    const margin = window.innerHeight * 0.1;
    const bounds = element.getBoundingClientRect();
    if (bounds.top < window.innerHeight + margin && bounds.bottom > 0) return;

    element.dataset.reveal = 'pending';
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        element.dataset.reveal = 'in';
        observer.disconnect();
      },
      { rootMargin: '0px 0px 10% 0px' },
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={className}
      style={delay ? ({ '--delay': `${delay}ms` } as CSSProperties) : undefined}
    >
      {children}
    </div>
  );
}
