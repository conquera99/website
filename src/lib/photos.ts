import manifest from 'content/photos.generated.json';

export type Photo = (typeof manifest.photos)[number];

export const photos: readonly Photo[] = manifest.photos;

export function pick(id: string): Photo {
  const photo = photos.find((candidate) => candidate.id === id);
  if (!photo) {
    throw new Error(`Unknown photo "${id}". Run \`npm run photos\` to refresh the photo index.`);
  }
  return photo;
}

export function photographAlt(photo: Photo, index: number): string {
  return [
    `Photograph ${index + 1} of ${photos.length}`,
    photo.camera && `taken on a ${photo.camera}`,
  ]
    .filter(Boolean)
    .join(', ');
}

/** `sizes` for a photograph shown as large as the viewport allows (lightbox). */
export function fittedSizes(photo: Photo): string {
  const ratio = `${photo.width}/${photo.height}`;
  // Shorter than the viewport is tall? Then height is the limit, else width.
  const byHeight = `${Math.round((photo.width / photo.height) * 86)}vh`;
  return photo.width < photo.height
    ? `(min-aspect-ratio: ${ratio}) ${byHeight}, 92vw`
    : `(min-aspect-ratio: ${ratio}) 92vw, ${byHeight}`;
}
