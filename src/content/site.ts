// Everything shown on the site that is not a photograph. The layout only
// reads from here.
import type { Glyph } from 'components/brand-icon';
import { pick, photos, type Photo } from 'lib/photos';

export { identity } from './identity';

export const socials = [
  { glyph: 'github', label: 'GitHub', href: 'https://github.com/conquera99' },
  { glyph: 'linkedin', label: 'LinkedIn', href: 'https://linkedin.com/in/conquera99' },
  { glyph: 'instagram', label: 'Instagram', href: 'https://instagram.com/conquera99' },
  { glyph: 'fivehundredpx', label: '500px', href: 'https://500px.com/conquera99' },
  { glyph: 'youtube', label: 'YouTube', href: 'https://youtube.com/@conquera99' },
  { glyph: 'facebook', label: 'Facebook', href: 'https://facebook.com/conquera99' },
  { glyph: 'x', label: 'X', href: 'https://twitter.com/conquera99' },
] satisfies { glyph: Glyph; label: string; href: string }[];

type Featured = { photo: Photo; alt: string };

export const home = {
  lede: ['I build web apps.', 'I take photographs.'],
  intro:
    'Based in Nunukan. I build things for the web with TypeScript and Next.js, and I shoot with a Fujifilm X-S10 — mostly while travelling.',
  hero: {
    photo: pick('DSCF3246-2'),
    alt: 'A boatwoman with a red paper parasol on still, misty water',
  } satisfies Featured,
  // Seen, out of focus, through the aperture of the 3D lens.
  lens: pick('DSCF2807-2'),
  featured: [
    {
      photo: pick('DSCF3472-2'),
      alt: 'Mist rolling over a forested valley, seen from a cable car',
    },
    { photo: pick('DSCF0605'), alt: 'Aerial view of waves breaking on a rocky turquoise shore' },
    { photo: pick('DSCF3085-2'), alt: 'Yellow blossoms in soft focus against dark leaves' },
    { photo: pick('DSCF3280-2'), alt: 'Stilt houses on a river beneath misty karst cliffs' },
    { photo: pick('DSCF0793'), alt: 'Tiered Balinese temple shrines against a blue sky' },
    { photo: pick('DSCF4243-2'), alt: 'A crowded street in an old town at dusk' },
    { photo: pick('DSCF3217-2'), alt: 'Performers holding paper parasols on a misty river' },
  ] satisfies Featured[],
};

export const developer = {
  lede: 'I build web applications end to end — from the database and the API to the interface.',
  // Taken from the topics of the repositories below.
  stack: [
    'TypeScript',
    'React',
    'Next.js',
    'Tailwind CSS',
    'Prisma',
    'PlanetScale',
    'CKEditor 5',
    'PWA',
  ],
  // The pinned repositories on github.com/conquera99, in that order.
  projects: [
    {
      name: 'photoworld',
      description: 'A CMS for picture galleries — manage pictures and their categories.',
      stack: ['Next.js', 'React'],
      source: 'https://github.com/conquera99/photoworld',
      demo: 'https://photoworld-nextjs.vercel.app/',
    },
    {
      name: 'vms',
      description: 'A management system for organisations: posts, pictures, assets and members.',
      stack: ['Next.js', 'Prisma', 'PlanetScale', 'Tailwind CSS'],
      source: 'https://github.com/conquera99/vms',
      demo: 'https://vsg.nunukan.net/',
    },
    {
      name: 'notes',
      description: 'An offline-first, local-only notes app built with Next.js 16 and CKEditor.',
      stack: ['Next.js', 'PWA', 'CKEditor 5'],
      source: 'https://github.com/conquera99/notes',
      demo: 'https://notes.nunukan.net',
    },
  ],
};

export const photography = {
  lede: 'Travel and landscape photography — the hobby that gets me away from a screen.',
};
