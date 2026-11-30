import type { ReactNode } from 'react';

// Interface glyphs, drawn on a 24 grid with a hairline stroke.
function Stroke({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function Arrow({ className }: { className?: string }) {
  return (
    <Stroke>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Stroke>
  );
}

export function ArrowUpRight({ className }: { className?: string }) {
  return (
    <Stroke>
      <path d="M7 17 17 7M8 7h9v9" />
    </Stroke>
  );
}

export function Chevron({ direction }: { direction: 'left' | 'right' }) {
  return (
    <Stroke>
      <path d={direction === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </Stroke>
  );
}

export function Close() {
  return (
    <Stroke>
      <path d="M6 6l12 12M18 6 6 18" />
    </Stroke>
  );
}
