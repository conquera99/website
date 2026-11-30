// Who the site is about. Kept free of imports so client components (the
// header) can read it without pulling in the rest of the content.
export const identity = {
  name: 'Benny',
  handle: 'conquera99',
  role: 'Fullstack developer',
  location: 'Nunukan',
  founded: 1996,
  // Set this where the site is deployed so link previews resolve.
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
  description: 'Benny — fullstack developer and photographer based in Nunukan.',
} as const;
