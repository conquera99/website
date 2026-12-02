'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { Lightbox } from 'components/lightbox';
import { PhotoImage } from 'components/photo-image';
import { photographAlt, type Photo } from 'lib/photos';

type GalleryProps = { photos: readonly Photo[] };
type Grid = { key: string; items: { photo: Photo; index: number }[] };

// Column widths of the grid at each breakpoint, for `next/image`.
const PORTRAIT_SIZES =
  '(min-width: 1280px) 300px, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw';
const LANDSCAPE_SIZES =
  '(min-width: 1280px) 616px, (min-width: 1024px) 50vw, (min-width: 640px) 66vw, 100vw';

const tileSizes = (photo: Photo) => (photo.width > photo.height ? LANDSCAPE_SIZES : PORTRAIT_SIZES);
const transitionName = (photo: Photo) => `photo-${photo.id}`;

// Nearly all frames share one portrait ratio, so they line up in rows.
// Landscape frames span two columns and sit happily beside them; frames with
// any other portrait ratio would stretch their whole row, so each of those
// ratios gets a grid of its own after the main one.
function gridsOf(photos: readonly Photo[]): Grid[] {
  const ratio = (photo: Photo) => `${photo.width}/${photo.height}`;
  const tall = (photo: Photo) => photo.width < photo.height;

  const counts = new Map<string, number>();
  for (const photo of photos) {
    if (tall(photo)) counts.set(ratio(photo), (counts.get(ratio(photo)) ?? 0) + 1);
  }
  const dominant = [...counts.keys()].sort(
    (a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0),
  )[0];

  const main: Grid = { key: 'main', items: [] };
  const others = new Map<string, Grid>();
  photos.forEach((photo, index) => {
    const odd = tall(photo) && ratio(photo) !== dominant;
    if (!odd) {
      main.items.push({ photo, index });
      return;
    }
    const key = ratio(photo);
    const grid = others.get(key) ?? { key, items: [] };
    grid.items.push({ photo, index });
    others.set(key, grid);
  });

  return [main, ...others.values()];
}

// The clicked frame can grow into the lightbox where the View Transitions API
// exists, and wherever motion is welcome.
const canMorph = () =>
  typeof document.startViewTransition === 'function' &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Gallery({ photos }: GalleryProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [morphed, setMorphed] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  // One observer raises every tile into view; tiles arriving together cascade.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const margin = window.innerHeight * 0.1;
    const waiting = Array.from(root.querySelectorAll<HTMLElement>('[data-tile]')).filter((tile) => {
      const { top, bottom } = tile.getBoundingClientRect();
      return top >= window.innerHeight + margin || bottom <= 0;
    });
    if (waiting.length === 0) return;

    for (const tile of waiting) tile.dataset.reveal = 'pending';

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry, order) => {
          if (!entry.isIntersecting) return;
          const tile = entry.target as HTMLElement;
          tile.style.setProperty('--delay', `${order * 70}ms`);
          tile.dataset.reveal = 'in';
          observer.unobserve(tile);
        });
      },
      { rootMargin: '0px 0px 10% 0px' },
    );
    for (const tile of waiting) observer.observe(tile);

    return () => observer.disconnect();
  }, []);

  // A link such as /photograph#DSCF3472-2 opens straight onto that frame.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;

    const index = photos.findIndex((photo) => photo.id === id);
    const tile = rootRef.current?.querySelectorAll<HTMLButtonElement>('[data-tile]')[index];
    if (!tile) return;

    tile.scrollIntoView({ block: 'center' });
    openerRef.current = tile;
    setMorphed(false);
    setOpenIndex(index);
  }, [photos]);

  const open = (index: number, tile: HTMLButtonElement) => {
    openerRef.current = tile;
    if (!canMorph()) {
      setMorphed(false);
      setOpenIndex(index);
      return;
    }

    // Named for the "before" snapshot only; the lightbox takes the name over.
    const name = transitionName(photos[index]);
    tile.style.viewTransitionName = name;
    document.startViewTransition(() => {
      flushSync(() => {
        setMorphed(true);
        setOpenIndex(index);
      });
      tile.style.viewTransitionName = '';
    });
  };

  const onTileClick = (index: number) => (event: MouseEvent<HTMLButtonElement>) =>
    open(index, event.currentTarget);

  // Not memoised: it reads the open photograph, and the lightbox only needs
  // the latest version whenever the index changes.
  const close = () => {
    const opener = openerRef.current;
    const photo = openIndex === null ? null : photos[openIndex];
    // Only shrink back into the tile while it is still the same photograph.
    const tile = opener && photo && opener.dataset.photo === photo.id ? opener : null;

    if (!tile || !photo || !canMorph()) {
      setOpenIndex(null);
      return;
    }

    // Unnamed for the "before" snapshot; the tile takes the name over.
    const name = transitionName(photo);
    const transition = document.startViewTransition(() => {
      flushSync(() => setOpenIndex(null));
      tile.style.viewTransitionName = name;
    });
    transition.finished.finally(() => {
      tile.style.viewTransitionName = '';
    });
  };

  const navigate = useCallback((index: number) => {
    setOpenIndex((current) => (current === null ? current : index));
  }, []);

  return (
    <>
      <div ref={rootRef} className="gallery-stack" inert={openIndex !== null}>
        {gridsOf(photos).map((grid) => (
          <div key={grid.key} className="gallery">
            {grid.items.map(({ photo, index }) => (
              <button
                key={photo.id}
                type="button"
                className={`tile${photo.width > photo.height ? ' tile--wide' : ''}`}
                data-tile
                data-photo={photo.id}
                onClick={onTileClick(index)}
              >
                <PhotoImage
                  photo={photo}
                  alt={photographAlt(photo, index)}
                  sizes={tileSizes(photo)}
                  thumbnail
                />
              </button>
            ))}
          </div>
        ))}
      </div>
      {openIndex !== null ? (
        <Lightbox
          photos={photos}
          index={openIndex}
          alt={photographAlt(photos[openIndex], openIndex)}
          morphed={morphed}
          onNavigate={navigate}
          onClose={close}
        />
      ) : null}
    </>
  );
}
