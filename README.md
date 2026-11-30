# conquera99-web

Personal site of Benny — fullstack developer and photographer.
Built with [Next.js](https://nextjs.org/) 16 (App Router), React 19, Tailwind CSS 4 and TypeScript.

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Script                    | What it does                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| `npm run dev`             | Development server. Runs the photo indexer first (a no-op unless the photographs changed). |
| `npm run build` / `start` | Production build and server. Also runs the photo indexer first.                            |
| `npm run photos`          | Forces the photo index and link-preview image to be rebuilt.                               |
| `npm run lint`            | ESLint (flat config in `eslint.config.mjs`).                                               |
| `npm run typecheck`       | TypeScript.                                                                                |

## Where things live

| Path                       | Purpose                                                                                                     |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/content/site.ts`      | All copy: social links, featured frames, stack and projects. Edit your content here.                        |
| `src/content/identity.ts`  | Name, role and location. Safe to import from client components.                                             |
| `src/styles/globals.css`   | The design system: colour tokens (light and dark), typography, motion and layout. Read the notes on motion. |
| `src/components/`          | Header, footer, the photograph primitive, the gallery and its lightbox, and the 3D lens on the home page.   |
| `src/app/`                 | The three pages: `/`, `/developer`, `/photograph`.                                                          |
| `src/pages/api/spotify.ts` | Now-playing endpoint for the Spotify API (unused by the pages for now).                                     |

## Photographs

Drop photographs into `public/images/`. The next `npm run dev` or `npm run build` indexes them into
`src/content/photos.generated.json` (do not edit by hand) and generates `public/og/home.jpg` for link previews.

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
