#!/usr/bin/env node
// Indexes every photo under public/images, newest first, so the site can
// reserve the right space before an image loads, fade in from a tiny
// placeholder and show how a frame was captured. Only a whitelist of EXIF tags
// is read: no GPS, and no timestamp beyond the year.
//
//   node scripts/photos.mjs           skip when nothing changed
//   node scripts/photos.mjs --force   rebuild the manifest
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import exifreader from 'exifreader';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_DIR = path.join(root, 'public', 'images');
const MANIFEST = path.join(root, 'src', 'content', 'photos.generated.json');
const OG_DIR = path.join(root, 'public', 'og');
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg']);

// Link-preview card (1200x630). 'south' keeps the photographer's mark, which
// sits near the bottom edge of every frame.
const OG = { source: 'DSCF3085-2.jpg', width: 1200, height: 630, position: 'south' };

// Bump when the manifest's shape or ordering changes, so an index built by an
// older version of this script is rebuilt.
const VERSION = 1;

const BRANDS = { FUJIFILM: 'Fujifilm', NIKON: 'Nikon', CANON: 'Canon', SONY: 'Sony' };

const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

async function listPhotos(dir, prefix = '') {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      files.push(...(await listPhotos(path.join(dir, entry.name), `${prefix}${entry.name}/`)));
    } else if (IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      const file = path.join(dir, entry.name);
      const { size } = await stat(file);
      files.push({ file, name: `${prefix}${entry.name}`, size });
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

async function describe(photo) {
  const buffer = await readFile(photo.file);
  const { width, height } = await sharp(buffer, { failOn: 'none' }).metadata();

  // A ~10px thumbnail is enough for the blurred placeholder and costs ~100 bytes.
  const blurWidth = width >= height ? 12 : 8;
  const blur = await sharp(buffer, { failOn: 'none' })
    .rotate()
    .resize(blurWidth, Math.max(1, Math.round((blurWidth * height) / width)), { fit: 'fill' })
    .webp({ quality: 20 })
    .toBuffer();

  const stem = path.posix.basename(photo.name).replace(/\.[^.]+$/, '');
  return {
    id: stem.replace(/\s+/g, '-'),
    src: encodeURI(`/images/${photo.name}`),
    width,
    height,
    blur: `data:image/webp;base64,${blur.toString('base64')}`,
    ...readExif(buffer, photo.name),
  };
}

async function buildOpenGraphImage(photos) {
  const source = photos.find((photo) => path.basename(photo.name) === OG.source);
  if (!source) {
    console.warn(`photos: skipped link-preview image, ${OG.source} not found`);
    return false;
  }
  await mkdir(OG_DIR, { recursive: true });
  await sharp(source.file, { failOn: 'none' })
    .rotate()
    .resize(OG.width, OG.height, { fit: 'cover', position: OG.position })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(path.join(OG_DIR, 'home.jpg'));
  return true;
}

function serialize(manifest) {
  // One photo per line keeps the generated file reviewable.
  const lines = manifest.photos.map((photo) => `    ${JSON.stringify(photo)}`);
  return `{\n  "version": ${manifest.version},\n  "signature": "${manifest.signature}",\n  "photos": [\n${lines.join(',\n')}\n  ]\n}\n`;
}

async function main() {
  const started = Date.now();
  const photos = await listPhotos(SOURCE_DIR);
  if (photos.length === 0) {
    console.error(`photos: no images found in ${path.relative(root, SOURCE_DIR)}`);
    process.exit(1);
  }

  // Name + size, not mtime, so a fresh checkout on CI does not rebuild.
  const signature = createHash('sha1')
    .update(photos.map((photo) => `${photo.name}:${photo.size}`).join('|'))
    .digest('hex');
  const preview = path.join(OG_DIR, 'home.jpg');

  if (!process.argv.includes('--force')) {
    const [current, previewReady] = await Promise.all([
      readFile(MANIFEST, 'utf8').then(
        (text) => JSON.parse(text),
        () => null,
      ),
      stat(preview).then(
        (s) => s.size > 0,
        () => false,
      ),
    ]);
    if (current?.version === VERSION && current?.signature === signature && previewReady) return;
  }

  const manifest = { version: VERSION, signature, photos: [] };
  for (const photo of photos) manifest.photos.push(await describe(photo));
  // Newest first, like a photographer would hang them.
  manifest.photos.sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || natural(a.id, b.id));
  await buildOpenGraphImage(photos);
  await mkdir(path.dirname(MANIFEST), { recursive: true });
  await writeFile(MANIFEST, serialize(manifest));

  const blurBytes = manifest.photos.reduce((sum, photo) => sum + photo.blur.length, 0);
  console.log(
    `photos: indexed ${manifest.photos.length} photos ` +
      `(${(blurBytes / 1024).toFixed(1)} KB of placeholders, ${Date.now() - started} ms)`,
  );
}

main().catch((error) => {
  console.error(`photos: ${error.message}`);
  process.exit(1);
});
