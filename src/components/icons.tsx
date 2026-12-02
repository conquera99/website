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

export function Sun() {
  return (
    <Stroke>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M4.8 4.8l1.7 1.7M17.5 17.5l1.7 1.7M4.8 19.2l1.7-1.7M17.5 6.5l1.7-1.7" />
    </Stroke>
  );
}

export function Monitor() {
  return (
    <Stroke>
      <rect x="3" y="4.5" width="18" height="12.5" rx="1.5" />
      <path d="M9 20.5h6M12 17v3.5" />
    </Stroke>
  );
}

export function Moon() {
  return (
    <Stroke>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </Stroke>
  );
}

export function Check() {
  return (
    <Stroke>
      <path d="M5.5 12.5l4 4 9-9" />
    </Stroke>
  );
}
