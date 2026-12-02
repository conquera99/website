import type { Metadata } from 'next';

// The link-preview card, generated from a photograph by `npm run photos`.
const previewImage = {
  url: '/og/home.jpg',
  width: 1200,
  height: 630,
  alt: 'A photograph by Benny',
};

// `openGraph` is replaced rather than merged when a page sets it, so the
// preview image has to be attached to every page explicitly. Title and
// description are left out on purpose: they fall back to the page's own.
export const pageMetadata = (title: string, description: string): Metadata => ({
  title,
  description,
  openGraph: { images: [previewImage] },
});
