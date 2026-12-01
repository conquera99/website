# conquera99-web

Personal site of Benny — fullstack developer and photographer.
Built with [Next.js](https://nextjs.org/) 16 (App Router), React 19, Tailwind CSS 4 and TypeScript.

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Script                    | What it does                                                                 |
| ------------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`             | Development server. Converts any new or changed photograph first.            |
| `npm run build` / `start` | Production build and server. Also converts new or changed photographs first. |
| `npm run photos`          | Reconverts every photograph from its original.                               |
| `npm run logo`            | Regenerates the animated logo paths and standalone SVG from `public/logo.png`. |
| `npm run lint`            | ESLint (flat config in `eslint.config.mjs`).                                 |
| `npm run typecheck`       | TypeScript.                                                                  |

## Where things live

| Path                       | Purpose                                                                                                     |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/content/site.ts`      | All copy: social links, featured frames, stack and projects. Edit your content here.                        |
| `src/content/identity.ts`  | Name, role and location. Safe to import from client components.                                             |
| `src/styles/globals.css`   | The design system: colour tokens (light and dark), typography, motion and layout. Read the notes on motion. |
| `src/components/`          | Header, footer, the animated calligraphic logo, the photograph primitive, the gallery and its lightbox, and the 3D lens on the home page. |
| `src/app/`                 | The three pages: `/`, `/developer`, `/photograph`.                                                          |
| `src/pages/api/spotify.ts` | Now-playing endpoint for the Spotify API (unused by the pages for now).                                     |
| `photos/`                  | Photograph originals. Large, and not committed.                                                             |
| `public/images/`           | The web copies the site serves, generated from the originals. Committed.                                    |
| `public/logo.png`          | Source calligraphy (`林运昇` / `JunTeng`); `scripts/logo.mjs` generates `src/components/logo-paths.generated.json` and `public/logo-animated.svg`. |
| `scripts/photos.mjs`       | Makes one from the other, and writes the photo index.                                                       |

## Photographs

Drop originals into `photos/`. The next `npm run dev` or `npm run build` converts whatever is new or changed
into a web copy in `public/images/`: at most 2560px on the long edge, WebP, and with the metadata stripped. It
then rewrites the photo index, `src/content/photos.generated.json` (do not edit it by hand), and the link-preview
image, `public/og/home.jpg`.

The originals are large, so they are left out of git, and the copies are committed instead. A fresh clone has no
originals and needs none: it builds from the copies.

- The gallery shows the **newest first**.
- Frames are **never cropped**. Landscape frames span two columns; frames with an unusual aspect ratio get a grid of their own.
- Only a whitelist of EXIF tags is read for the lightbox: camera, lens, focal length, aperture, shutter, ISO and year. GPS is never read.

## Motion and performance

Animations only ever change `transform`, `opacity` or `clip-path`. The largest elements of the first screen are
revealed by a curtain or an overlay rather than faded or moved, because Chrome does not count such elements as
painted (the LCP metric) until their animation ends. `prefers-reduced-motion` turns all of it off.

The 3D lens on the home page (`src/components/lens.tsx`) is CSS transforms only — no 3D library. Its nine iris
blades tile the disc exactly at every aperture, which the comments in that file explain how to keep true. It sits
below the first screen, runs on the compositor alone, and pauses itself whenever it is out of view. The photograph
seen through it is the blurred placeholder of `home.lens` in `src/content/site.ts`, so it costs no extra request.

## TypeScript

`typescript` is an alias for the official `@typescript/typescript6` package and `@typescript/native` is TypeScript 7.
TypeScript 7 ships without the JavaScript compiler API that `typescript-eslint` still needs, so this is the
side-by-side setup recommended in the [TypeScript 7 announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0).
`npx tsc` runs TypeScript 7.

## Environment

Copy `.env.template` to `.env.local`.

| Variable               | Purpose                                                  |
| ---------------------- | -------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL` | Where the site is served; used to resolve link previews. |
| `SPOTIFY_*`            | Credentials for `/api/spotify`.                          |
