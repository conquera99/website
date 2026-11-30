'use client';

import Image from 'next/image';
import { useState, type AnimationEvent, type CSSProperties } from 'react';
import type { Photo } from 'lib/photos';

type PhotoImageProps = {
  photo: Photo;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
  /** A small grid or strip preview, which needs less quality than a hero. */
  thumbnail?: boolean;
};

// A photograph with its space reserved (no layout shift) and a tiny blurred
// placeholder over it. The placeholder fades out once the photograph has
// loaded; the photograph itself is never faded or moved, so the browser can
// count it as painted as soon as it arrives.
export function PhotoImage({
  photo,
  alt,
  sizes,
  className,
  priority = false,
  thumbnail = false,
}: PhotoImageProps) {
  // idle → loaded (the file has decoded) → settled (the fade has finished)
  const [state, setState] = useState<'idle' | 'loaded' | 'settled'>('idle');

  // next/image calls onLoad once the file has decoded, including when it was
  // already complete before hydration.
  const onPlaceholderGone = (event: AnimationEvent<HTMLDivElement>) => {
    if (event.animationName === 'placeholder-out') setState('settled');
  };

  return (
    <div
      className={`photo${className ? ` ${className}` : ''}`}
      data-state={state}
      onAnimationEnd={onPlaceholderGone}
      style={
        {
          '--blur': `url("${photo.blur}")`,
          aspectRatio: `${photo.width} / ${photo.height}`,
        } as CSSProperties
      }
    >
      <Image
        src={photo.src}
        alt={alt}
        fill
        sizes={sizes}
        quality={thumbnail ? 65 : 75}
        priority={priority}
        onLoad={() => setState('loaded')}
      />
    </div>
  );
}
