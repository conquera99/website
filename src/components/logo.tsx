'use client';

import { useEffect, useId, useRef, type CSSProperties } from 'react';
import data from './logo-paths.generated.json';

type LogoPart = 'monogram' | 'all';

type LogoProps = {
  /** Show just the calligraphic 林 mark or the full 林 运昇 JunTeng lockup. */
  part?: LogoPart;
  /** Write immediately on load, or wait until the mark scrolls into view. */
  play?: 'load' | 'visible';
  /** Accessible name when the logo stands alone; omit when paired with text. */
  label?: string;
  /** Override the writing duration, in seconds. */
  seconds?: number;
  className?: string;
};

const PAD = 8;

// Calligraphic mark (林 运昇 JunTeng) drawn stroke by stroke. The vector
// outlines sit behind an SVG mask whose centre-line strokes animate along
// their length, uncovering the brush ink in writing order.
export function Logo({ part = 'all', play = 'load', label, seconds, className }: LogoProps) {
  const ref = useRef<SVGSVGElement>(null);
  const maskId = `logo-pen-${useId().replace(/:/g, '')}`;

  const parts = part === 'monogram' ? data.parts.filter((item) => item.id === 'monogram') : data.parts;
  const monogram = part === 'monogram' ? parts[0] : undefined;

  let vx = 0;
  let vy = 0;
  let vw = data.width;
  let vh = data.height;
  let span = 1;

  if (monogram) {
    const [bx = 0, by = 0, bw = data.width, bh = data.height] = monogram.box;
    vx = Math.max(0, bx - PAD);
    vy = Math.max(0, by - PAD);
    vw = Math.min(data.width - vx, bw + PAD * 2);
    vh = Math.min(data.height - vy, bh + PAD * 2);
    span = Math.max(...monogram.strokes.map((stroke) => stroke.to), 0.001);
  }

  const duration = seconds ?? Number((data.seconds * span).toFixed(2));

  useEffect(() => {
    const element = ref.current;
    if (!element || play !== 'visible') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const bounds = element.getBoundingClientRect();
    if (bounds.top < window.innerHeight && bounds.bottom > 0) {
      element.dataset.play = 'true';
      return;
    }

    element.dataset.armed = 'true';
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        delete element.dataset.armed;
        element.dataset.play = 'true';
        observer.disconnect();
      },
      { threshold: 0.2 },
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, [play]);

  return (
    <svg
      ref={ref}
      viewBox={`${vx} ${vy} ${vw} ${vh}`}
      className={className ? `logo ${className}` : 'logo'}
      data-play={play === 'load' ? 'true' : undefined}
      style={{ '--logo-seconds': `${duration}s` } as CSSProperties}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x={vx} y={vy} width={vw} height={vh}>
          <rect x={vx} y={vy} width={vw} height={vh} fill="#000" />
          <g className="logo__pen">
            {parts.flatMap((section) =>
              section.strokes.map((stroke, index) => (
                <path
                  key={`${section.id}-${index}`}
                  className="logo__run"
                  d={stroke.d}
                  strokeWidth={stroke.width}
                  pathLength={1}
                  style={
                    {
                      '--from': Number((stroke.from / span).toFixed(4)),
                      '--to': Number((stroke.to / span).toFixed(4)),
                    } as CSSProperties
                  }
                />
              )),
            )}
          </g>
        </mask>
      </defs>
      <g className="logo__ink" mask={`url(#${maskId})`}>
        {parts.map((section) => (
          <path key={section.id} d={section.outline} />
        ))}
      </g>
    </svg>
  );
}
