'use client';

import { decode } from 'blurhash';
import { useEffect, useRef } from 'react';

type BlurHashProps = {
  hash: string;
  width: number;
  height: number;
  className?: string;
};

const LONG_EDGE = 32;

// Decodes a compact BlurHash string onto a small canvas and lets the browser
// upscale it smoothly. Because BlurHash is already a low-frequency cosine
// field, no CSS blur filter is needed.
export function BlurHash({ hash, width, height, className }: BlurHashProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const canvasWidth =
    width >= height ? LONG_EDGE : Math.max(8, Math.round((LONG_EDGE * width) / height));
  const canvasHeight =
    height >= width ? LONG_EDGE : Math.max(8, Math.round((LONG_EDGE * height) / width));

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx) return;

    try {
      const pixels = decode(hash, canvasWidth, canvasHeight);
      const imageData = ctx.createImageData(canvasWidth, canvasHeight);
      imageData.data.set(pixels);
      ctx.putImageData(imageData, 0, 0);
    } catch {
      /* Leave the surface background showing if a hash is invalid. */
    }
  }, [hash, canvasWidth, canvasHeight]);

  return (
    <canvas
      ref={ref}
      width={canvasWidth}
      height={canvasHeight}
      className={className}
      aria-hidden="true"
    />
  );
}
