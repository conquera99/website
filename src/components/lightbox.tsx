'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type TouchEvent } from 'react';
import { createPortal } from 'react-dom';
import { BlurHash } from 'components/blurhash';
import { Chevron, Close } from 'components/icons';
import { fittedSizes, type Photo } from 'lib/photos';

type LightboxProps = {
  photos: readonly Photo[];
  index: number;
  alt: string;
  /** A native view transition is already animating the open or close. */
  morphed: boolean;
  onNavigate: (index: number) => void;
  onClose: () => void;
};

export function Lightbox({ photos, index, alt, morphed, onNavigate, onClose }: LightboxProps) {
  const photo = photos[index];
  const count = photos.length;
  const previous = (index + count - 1) % count;
  const next = (index + 1) % count;
  const neighbours = count > 1 ? [previous, next] : [];

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // Move focus in, hold the page still, then put focus back where it was.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = 'hidden';
    closeRef.current?.focus({ preventScroll: true });

    return () => {
      document.documentElement.style.overflow = overflow;
      opener?.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowRight') onNavigate((index + 1) % count);
      else if (event.key === 'ArrowLeft') onNavigate((index - 1 + count) % count);
      else if (event.key === 'Tab') {
        const focusable =
          dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])');
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [index, count, onNavigate, onClose]);

  const onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  };

  const onTouchEnd = (event: TouchEvent) => {
    const start = touchStart.current;
    const touch = event.changedTouches[0];
    touchStart.current = null;
    if (!start) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    // A deliberate horizontal swipe, not a stray drag.
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      onNavigate((index + (dx < 0 ? 1 : count - 1)) % count);
    }
  };

  const exposure = [
    photo.camera,
    photo.lens,
    photo.focal && `${photo.focal}mm`,
    photo.aperture && `f/${photo.aperture}`,
    photo.shutter,
    photo.iso && `ISO ${photo.iso}`,
  ].filter(Boolean);

  // Rendered at the body: a fixed dialog must not depend on where in the page
  // it was opened from.
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Photograph ${index + 1} of ${count}`}
      className="lightbox"
      data-morphed={morphed || undefined}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <button
        ref={closeRef}
        type="button"
        className="lightbox__button lightbox__close"
        onClick={onClose}
        aria-label="Close photograph"
      >
        <Close />
      </button>

      <div className="lightbox__stage">
        <LightboxFrame key={photo.id} photo={photo} alt={alt} />
      </div>

      <div className="lightbox__bar">
        <p className="lightbox__meta">
          <span className="lightbox__count">
            {index + 1} / {count}
          </span>
          <br />
          {exposure.join(' · ')}
        </p>
        {count > 1 ? (
          <div className="lightbox__controls">
            <button
              type="button"
              className="lightbox__button"
              onClick={() => onNavigate(previous)}
              aria-label="Previous photograph"
            >
              <Chevron direction="left" />
            </button>
            <button
              type="button"
              className="lightbox__button"
              onClick={() => onNavigate(next)}
              aria-label="Next photograph"
            >
              <Chevron direction="right" />
            </button>
          </div>
        ) : null}
      </div>

      {/* Warm the neighbouring frames so stepping through feels instant. */}
      <div className="hidden" aria-hidden="true">
        {neighbours.map((neighbour) => (
          <Image
            key={photos[neighbour].id}
            src={photos[neighbour].src}
            alt=""
            fill
            loading="eager"
            sizes={fittedSizes(photos[neighbour])}
          />
        ))}
      </div>
    </div>,
    document.body,
  );
}

function LightboxFrame({ photo, alt }: { photo: Photo; alt: string }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="lightbox__frame" style={{ viewTransitionName: `photo-${photo.id}` }}>
      {!loaded ? (
        <BlurHash
          hash={photo.blurhash}
          width={photo.width}
          height={photo.height}
          className="lightbox__blur"
        />
      ) : null}
      <Image
        src={photo.src}
        alt={alt}
        fill
        priority
        sizes={fittedSizes(photo)}
        style={{ objectFit: 'contain' }}
        onLoad={(event) => {
          if (event.currentTarget.naturalWidth > 0) setLoaded(true);
        }}
      />
    </div>
  );
}
