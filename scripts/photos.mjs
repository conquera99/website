#!/usr/bin/env node
// Turns the photographs in `photos/` into what the site serves, and indexes
// them, newest first, so a page can reserve the right space before an image
// loads, fade in from a tiny placeholder and show how a frame was captured.
//
//   photos/          originals: large, and kept out of git
//   public/images/   web copies: at most 2560px on the long edge, WebP, no
//                    metadata; committed, so the site builds without the
//                    originals
//
// Only a whitelist of EXIF tags is read from an original: no GPS, and no
// timestamp beyond the year.
//
//   node scripts/photos.mjs           convert only what changed
//   node scripts/photos.mjs --force   convert everything
//
// With no originals to hand (a fresh clone, a CI build) it leaves the
// committed copies and the index alone.
import { mkdir, readdir, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encode } from 'blurhash';
import exifreader from 'exifreader';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_DIR = path.join(root, 'photos');
const OUTPUT_DIR = path.join(root, 'public', 'images');
const MANIFEST = path.join(root, 'src', 'content', 'photos.generated.json');
const PREVIEW = path.join(root, 'public', 'og', 'home.jpg');
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg']);

const LONG_EDGE = 2560;
const WEBP = { quality: 80, effort: 6, preset: 'picture' };

// Link-preview card (1200x630). 'south' keeps the photographer's mark, which
// sits near the bottom edge of every frame.
const PREVIEW_PHOTO = { id: 'DSCF3085-2', width: 1200, height: 630, position: 'south' };

// Bump when the copies or the index change in shape, so work done by an older
// version of this script is redone.
const VERSION = 3;

const BRANDS = { FUJIFILM: 'Fujifilm', NIKON: 'Nikon', CANON: 'Canon', SONY: 'Sony' };

const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
const exists = (file) =>
  stat(file).then(
    () => true,
    () => false,
  );

// `photos/a/b.jpg` becomes `public/images/a/b.webp`, served at `/images/a/b.webp`.
const outputName = (name) => name.replace(/\.[^.]+$/, '.webp');
const outputFile = (name) => path.join(OUTPUT_DIR, outputName(name));

async function listPhotos(dir, prefix = '') {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      files.push(...(await listPhotos(path.join(dir, entry.name), `${prefix}${entry.name}/`)));
    } else if (IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      const file = path.join(dir, entry.name);
      const { size, mtimeMs } = await stat(file);
      files.push({ file, name: `${prefix}${entry.name}`, size, modified: mtimeMs });
    }
  }
  return files.sort((a, b) => natural(a.name, b.name));
}

const ratio = (value) => {
  if (!Array.isArray(value) || value.length < 2 || !value[1]) return null;
  return value[0] / value[1];
};

function readExif(buffer, name) {
  const empty = {
    camera: null,
    lens: null,
    focal: null,
    aperture: null,
    shutter: null,
    iso: null,
    year: null,
  };
  let tags;
  try {
    tags = exifreader.load(buffer, { expanded: false });
  } catch (error) {
    console.warn(`photos: could not read EXIF from ${name} (${error.message})`);
    return empty;
  }
  const value = (tag) => tags[tag]?.value;
  const first = (tag) => {
    const v = value(tag);
    return Array.isArray(v) ? v[0] : v;
  };

  const make = String(value('Make') ?? '').trim();
  const model = String(value('Model') ?? '').trim();
  const brand = make.split(/\s+/)[0];
  const modelShort = model.replace(new RegExp(`^${brand}\\s*`, 'i'), '').trim();
  const camera = brand ? `${BRANDS[brand] ?? brand} ${modelShort}`.trim() : model;

  const seconds = ratio(value('ExposureTime'));
  let shutter = null;
  if (seconds) {
    const denominator = Math.round(1 / seconds);
    shutter = denominator <= 1 ? '1s' : `1/${denominator}`;
  }

  // Zoom lenses report intermediate focal lengths (25.1mm): show the rounded one.
  const focal = ratio(value('FocalLength'));
  const rawLens = String(first('LensModel') ?? '')
    .replace(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*mm/gi, '$1–$2mm')
    .replace(/(\d)\.0(?=\D|$)/g, '$1')
    .replace(/(\d+)\s*mm/gi, '$1mm')
    .replace(/[fF]\/(?=[\d.])/g, 'f/')
    .replace(/(f\/[\d.]+)-([\d.]+)/g, '$1–$2')
    .trim();
  // Keep "17–70mm f/2.8", drop marketing suffixes such as "DiIII-A VC RXD B070X".
  const lens = /\s/.test(rawLens)
    ? /^.*?mm(?:\s*f\/[\d.]+(?:–[\d.]+)?)?/.exec(rawLens)?.[0]
    : rawLens;

  const iso = value('ISOSpeedRatings');
  const year = /^\d{4}/.exec(String(value('DateTimeOriginal') ?? ''))?.[0];

  return {
    camera: camera || null,
    lens: lens || null,
    focal: focal ? Math.round(focal) : null,
    aperture: ratio(value('FNumber')),
    shutter,
    iso: Array.isArray(iso) ? iso[0] : (iso ?? null),
    year: year ? Number(year) : null,
  };
}

// Upright, no larger than LONG_EDGE, and with nothing but pixels left in it.
const convert = (photo) =>
  sharp(photo.file, { failOn: 'none' })
    .rotate()
    .resize({ width: LONG_EDGE, height: LONG_EDGE, fit: 'inside', withoutEnlargement: true })
    .webp(WEBP)
    .toFile(outputFile(photo.name));

async function describe(photo, size, original) {
  // Compact BlurHash (~30 chars) decoded client-side onto a small canvas while
  // the photograph loads.
  const longEdge = 32;
  const hashWidth =
    size.width >= size.height
      ? longEdge
      : Math.max(8, Math.round((longEdge * size.width) / size.height));
  const hashHeight =
    size.height >= size.width
      ? longEdge
      : Math.max(8, Math.round((longEdge * size.height) / size.width));
  const { data, info } = await sharp(original, { failOn: 'none' })
    .rotate()
    .resize(hashWidth, hashHeight, { fit: 'fill' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const blurhash = encode(
    new Uint8ClampedArray(data),
    info.width,
    info.height,
    size.width >= size.height ? 4 : 3,
    size.height >= size.width ? 4 : 3,
  );

  const stem = path.posix.basename(photo.name).replace(/\.[^.]+$/, '');
  return {
    id: stem.replace(/\s+/g, '-'),
    src: encodeURI(`/images/${outputName(photo.name)}`),
    width: size.width,
    height: size.height,
    blurhash,
    ...readExif(original, photo.name),
    // How to tell whether this copy is still up to date.
    original: { name: photo.name, size: photo.size, modified: photo.modified },
  };
}

const isCurrent = (photo, entry) =>
  entry?.original?.name === photo.name &&
  entry.original.size === photo.size &&
  entry.original.modified === photo.modified;

async function buildPreview(photos) {
  const photo = photos.find((candidate) => candidate.id === PREVIEW_PHOTO.id);
  if (!photo) {
    console.warn(`photos: skipped link-preview image, ${PREVIEW_PHOTO.id} not found`);
    return false;
  }
  await mkdir(path.dirname(PREVIEW), { recursive: true });
  await sharp(path.join(OUTPUT_DIR, decodeURI(photo.src).replace(/^\/images\//, '')))
    .resize(PREVIEW_PHOTO.width, PREVIEW_PHOTO.height, {
      fit: 'cover',
      position: PREVIEW_PHOTO.position,
    })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(PREVIEW);
  return true;
}

function serialize(manifest) {
  // One photo per line keeps the generated file reviewable.
  const lines = manifest.photos.map((photo) => `    ${JSON.stringify(photo)}`);
  return `{\n  "version": ${manifest.version},\n  "photos": [\n${lines.join(',\n')}\n  ]\n}\n`;
}

const readIndex = () => readFile(MANIFEST, 'utf8').then(JSON.parse, () => null);

// No originals: a fresh clone or CI. The committed copies are all there is.
async function withoutOriginals(index) {
  if (!index) {
    console.error(
      `photos: no photographs in ${path.relative(root, SOURCE_DIR)} and no index to fall back on`,
    );
    process.exit(1);
  }
  const missing = [];
  for (const photo of index.photos) {
    const file = path.join(OUTPUT_DIR, decodeURI(photo.src).replace(/^\/images\//, ''));
    if (!(await exists(file))) missing.push(photo.src);
  }
  if (missing.length > 0) {
    console.warn(
      `photos: ${missing.length} of ${index.photos.length} indexed photographs are missing from ` +
        `${path.relative(root, OUTPUT_DIR)}; the originals are in ${path.relative(root, SOURCE_DIR)}, which is not in git`,
    );
  }
  if (!(await exists(PREVIEW))) await buildPreview(index.photos);
}

async function main() {
  const started = Date.now();
  const photos = await listPhotos(SOURCE_DIR).catch(() => []);
  const index = await readIndex();
  const previewReady = await exists(PREVIEW);
  if (photos.length === 0) return withoutOriginals(index);

  const force = process.argv.includes('--force');
  const previous = new Map(
    (index?.version === VERSION ? index.photos : []).map((photo) => [photo.original?.name, photo]),
  );
  const unchanged =
    !force &&
    index?.photos.length === photos.length &&
    previewReady &&
    (
      await Promise.all(
        photos.map(async (photo) =>
          Boolean(
            isCurrent(photo, previous.get(photo.name)) && (await exists(outputFile(photo.name))),
          ),
        ),
      )
    ).every(Boolean);
  if (unchanged) return;

  await mkdir(OUTPUT_DIR, { recursive: true });
  const manifest = { version: VERSION, photos: [] };
  let converted = 0;
  for (const photo of photos) {
    const entry = previous.get(photo.name);
    if (!force && isCurrent(photo, entry) && (await exists(outputFile(photo.name)))) {
      manifest.photos.push(entry);
      continue;
    }
    await mkdir(path.dirname(outputFile(photo.name)), { recursive: true });
    const size = await convert(photo);
    manifest.photos.push(await describe(photo, size, await readFile(photo.file)));
    converted++;
  }
  // Newest first, like a photographer would hang them.
  manifest.photos.sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || natural(a.id, b.id));

  // Copies the previous index listed that no original produces any more.
  const produced = new Set(photos.map((photo) => outputName(photo.name)));
  const removed = [];
  for (const photo of index?.photos ?? []) {
    const name = decodeURI(photo.src).replace(/^\/images\//, '');
    if (produced.has(name)) continue;
    if (
      await unlink(path.join(OUTPUT_DIR, name)).then(
        () => true,
        () => false,
      )
    )
      removed.push(name);
  }

  await buildPreview(manifest.photos);
  await mkdir(path.dirname(MANIFEST), { recursive: true });
  await writeFile(MANIFEST, serialize(manifest));

  const bytes = (
    await Promise.all(manifest.photos.map((photo) => stat(outputFile(photo.original.name))))
  ).reduce((sum, file) => sum + file.size, 0);
  console.log(
    `photos: ${manifest.photos.length} photographs in ${path.relative(root, OUTPUT_DIR)} ` +
      `(${(bytes / 1048576).toFixed(1)} MB): ${converted} converted, ` +
      `${manifest.photos.length - converted} unchanged, ${removed.length} removed, ${Date.now() - started} ms`,
  );
}

main().catch((error) => {
  console.error(`photos: ${error.message}`);
  process.exit(1);
});
