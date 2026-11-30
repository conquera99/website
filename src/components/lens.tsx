'use client';

import { useEffect, useRef, type CSSProperties, type PointerEvent } from 'react';
import type { Photo } from 'lib/photos';

type LensProps = {
  /** The photograph seen, out of focus, through the aperture. */
  photo: Photo;
  className?: string;
};

// A wireframe lens in 3D: a ring of aperture stops that turns, an iris of nine
// blades that opens and closes with it, and, deep inside, a blurred
// photograph. The motion is all CSS transforms; this file works out the
// geometry and adds the pointer tilt.
//
// Every length is in em. The lens sets its own font-size, so 1em is a
// twentieth of its width.
const IRIS = 7.2; // radius of the iris
const PIN = IRIS * 0.9; // each blade turns on a pin this far from the centre
const BLADES = 9;
const SEGMENTS = 18;
const STOPS = ['1.4', '2', '2.8', '4', '5.6', '8', '11', '16', 'A'];

// Where blade `index` turns, relative to the centre.
const pin = (index: number) => {
  const degrees = (index * 360) / BLADES;
  const radians = (degrees * Math.PI) / 180;
  return { degrees, x: PIN * Math.cos(radians), y: PIN * Math.sin(radians) };
};

const em = (value: number) => `${Number(value.toFixed(3))}em`;

// A blade is the strip between its own edge and the next blade's edge, so the
// nine together cover everything but the aperture. The strip is made by
// clipping the blade to the near side of the next blade's edge. Strip and
// blade each turn about their own pin, and because the blade sits inside the
// strip it also inherits the strip's turn — so its transform first turns that
// back, about the strip's pin, then turns about its own.
const blades = Array.from({ length: BLADES }, (_, index) => {
  const own = pin(index);
  const next = pin((index + 1) % BLADES);
  return {
    // A strip four radii wide and two tall, its top edge through the next pin.
    clip: { left: em(next.x - IRIS), top: em(next.y + IRIS), '--a': `${next.degrees}deg` },
    blade: {
      left: em(own.x - next.x),
      top: em(own.y - next.y - 2 * IRIS),
      '--ai': `${own.degrees}deg`,
      '--aj': `${next.degrees}deg`,
      // The next pin, as seen from the blade's own top-left corner.
      '--pjx': em(2 * IRIS - own.x + next.x),
      '--pjy': em(2 * IRIS - own.y + next.y),
    },
  };
});

const segments = Array.from({ length: SEGMENTS }, (_, index) => index);

export function Lens({ photo, className }: LensProps) {
  const ref = useRef<HTMLDivElement>(null);

  // Nothing moves while the lens is out of view. Pausing freezes the motion
  // where it is, so it needs no head start to look continuous when it returns.
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) =>
      element.toggleAttribute('data-offscreen', !entry.isIntersecting),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Lean a little towards the pointer, so it reads as an object rather than a
  // picture. Touch devices simply get the slow tumble.
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const element = ref.current;
    if (!element || event.pointerType === 'touch') return;
    const bounds = element.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;
    element.style.setProperty('--tilt-x', `${(-y * 16).toFixed(1)}deg`);
    element.style.setProperty('--tilt-y', `${(x * 16).toFixed(1)}deg`);
  };

  const onPointerLeave = () => {
    ref.current?.style.removeProperty('--tilt-x');
    ref.current?.style.removeProperty('--tilt-y');
  };

  return (
    <div
      ref={ref}
      className={`lens${className ? ` ${className}` : ''}`}
      aria-hidden="true"
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      style={{ '--blur': `url("${photo.blur}")` } as CSSProperties}
    >
      <div className="lens__tilt">
        <div className="lens__scene">
          <div className="lens__barrel">
            {segments.map((index) => (
              <div
                key={index}
                className="lens__segment"
                style={{ '--a': `${index * (360 / SEGMENTS)}deg` } as CSSProperties}
              >
                {index % 2 === 0 ? (
                  <span className="lens__stop">ƒ/{STOPS[index / 2]}</span>
                ) : (
                  <span className="lens__tick" />
                )}
              </div>
            ))}
          </div>

          <div className="lens__back" />

          <div className="lens__glass">
            <div className="lens__picture" />
            <span className="lens__spark" />
          </div>

          <div className="lens__iris">
            {blades.map((blade, index) => (
              <div key={index} className="lens__clip" style={blade.clip as CSSProperties}>
                <div
                  className={`lens__blade${index % 2 ? ' lens__blade--alt' : ''}`}
                  style={blade.blade as CSSProperties}
                />
              </div>
            ))}
          </div>

          <div className="lens__face" />
        </div>
      </div>
    </div>
  );
}
