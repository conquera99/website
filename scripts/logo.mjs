#!/usr/bin/env node
// Turns public/logo.png into what the animated logo is made of:
//
//   - the outline of the ink, as a vector path for each part of the mark;
//   - for every stroke, the line along its centre, in the order it is written;
//   - the site icons: the monogram on a tile, as SVG, ICO and PNG.
//
// The outlines are the drawing. The centre lines are the pen: laid over the
// drawing as a mask and uncovered in writing order, they let the ink appear
// stroke by stroke, exactly as drawn.
//
//   node scripts/logo.mjs             write the files
//   node scripts/logo.mjs --inspect   also write, into the temp folder, the
//                                     strokes drawn over the ink and the
//                                     writing frame by frame, to check them
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const sharp = require('sharp');
const ImageTracer = require('imagetracerjs');

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = path.join(root, 'public', 'logo.png');
const TARGET = {
  paths: path.join(root, 'src', 'components', 'logo-paths.generated.json'),
  standalone: path.join(root, 'public', 'logo-animated.svg'),
  // Served and linked by Next.js from where they are, by name.
  icon: path.join(root, 'src', 'app', 'icon.svg'),
  favicon: path.join(root, 'src', 'app', 'favicon.ico'),
  appleIcon: path.join(root, 'src', 'app', 'apple-icon.png'),
};
const SCRATCH = path.join(os.tmpdir(), 'conquera99-logo');
const inspect = process.argv.includes('--inspect');

const MARGIN = 6; // of empty space kept around the ink, in pixels
const SECONDS = 2.8; // the whole mark takes this long to write
const LIFT = 0.05; // the brush leaves the paper for this long between strokes
// How the writing time is shared. The small characters are few and quick.
const SHARE = { monogram: 0.56, given: 0.08, signature: 0.36 };
const ORDER = ['monogram', 'given', 'signature'];

const SHORT = 6; // a line shorter than this, in skeleton pixels, is a rough edge, not a stroke
const STRAIGHT = -0.7; // two pieces continue one stroke only where they leave a meeting point within about 45° of a straight line
const TOLERANCE = 0.25; // a stroke is cut where its width has changed by more than this
const PEN = 1.22; // the pen is this much wider than the ink it uncovers

// The monogram is a semi-cursive 林, and no rule guesses the order its strokes
// were brushed in. Each entry gives [start, end] of one stroke in writing
// order, in pixels of the crop from its top-left corner. Any stroke not named
// here is written after these, top to bottom.
const MONOGRAM = [
  // Upper horizontal sweeping left-to-right across both trees and looping back
  [[33, 631], [279, 483]],
  [[293, 445], [479, 393]],
  [[483, 383], [503, 491]],
  // Left vertical, top to bottom
  [[233, 141], [295, 743]],
  [[293, 773], [297, 1097]],
  // Left pie (down-left) and its serif
  [[269, 817], [31, 967]],
  [[209, 793], [237, 821]],
  // Diagonal rising from the left tree to the right
  [[293, 773], [475, 631]],
  // Right vertical, top to bottom
  [[455, 21], [503, 491]],
  [[503, 491], [475, 631]],
  [[475, 631], [501, 1141]],
  // Bottom connecting sweep and lower horizontal bar
  [[289, 1023], [497, 1129]],
  [[293, 773], [495, 781]],
  // Final sweeping right na
  [[501, 813], [771, 981]],
];

// The site icons are the monogram alone: the small characters and the
// signature would be a few pixels wide on a tab. The logo is white ink on
// nothing, which vanishes on a light browser theme, and a favicon cannot
// follow the theme switch in the header. So the mark stands on a tile in the
// colours of the light theme, which reads on any tab strip.
const ICON = {
  side: 64, // the tile is laid out on a square of this many units
  ground: '#15161a', // --fg
  ink: '#f5f4f1', // --bg
  corner: 0.22, // of the side, for the tab icons
  fill: { tab: 0.88, apple: 0.7 }, // of the side, how tall the mark stands
  // Of the side, the stroke that draws the tab icons a little bold: at a
  // few pixels, the thinner strokes of the brush would fade to grey.
  bold: 1.6,
  sizes: [16, 32, 48], // in the .ico, in pixels
  apple: 180, // iOS draws its own rounded frame, so the apple icon is square
};

// The ink is traced at full resolution; its strokes are found at half, which
// is plenty for lines down the middle of strokes.
const TRACE = {
  ltres: 0.6,
  qtres: 0.6,
  pathomit: 12,
  rightangleenhance: true,
  colorsampling: 0,
  numberofcolors: 2,
  mincolorratio: 0,
  colorquantcycles: 1,
  blurradius: 0,
  blurdelta: 20,
  strokewidth: 0,
  linefilter: false,
  scale: 1,
  roundcoords: 1,
  viewbox: false,
  desc: false,
  lcpr: 0,
  qcpr: 0,
};

const round = (value, decimals = 1) => Number(value.toFixed(decimals));

// ---------------------------------------------------------------- reading

async function readInk() {
  const { data, info } = await sharp(SOURCE).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 127) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
  }
  if (right < left) throw new Error('the logo has no ink');

  const box = {
    x: Math.max(0, left - MARGIN),
    y: Math.max(0, top - MARGIN),
    width: Math.min(width, right + MARGIN + 1) - Math.max(0, left - MARGIN),
    height: Math.min(height, bottom + MARGIN + 1) - Math.max(0, top - MARGIN),
  };
  const ink = new Uint8Array(box.width * box.height);
  for (let y = 0; y < box.height; y++) {
    for (let x = 0; x < box.width; x++) {
      ink[y * box.width + x] = data[((y + box.y) * width + x + box.x) * 4 + 3] > 127 ? 1 : 0;
    }
  }
  return { box, ink };
}

// Labels every connected shape of the ink.
function findShapes(ink, box) {
  const { width, height } = box;
  const labels = new Int32Array(width * height);
  const shapes = [];
  const stack = new Int32Array(width * height);
  for (let start = 0; start < ink.length; start++) {
    if (!ink[start] || labels[start]) continue;
    const id = shapes.length + 1;
    let count = 0;
    stack[count++] = start;
    labels[start] = id;
    const shape = { id, area: 0, left: width, top: height, right: -1, bottom: -1 };
    while (count > 0) {
      const i = stack[--count];
      const x = i % width;
      const y = (i - x) / width;
      shape.area++;
      shape.left = Math.min(shape.left, x);
      shape.right = Math.max(shape.right, x);
      shape.top = Math.min(shape.top, y);
      shape.bottom = Math.max(shape.bottom, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const n = ny * width + nx;
        if (ink[n] && !labels[n]) {
          labels[n] = id;
          stack[count++] = n;
        }
      }
    }
    shapes.push(shape);
  }
  return { labels, shapes };
}

// The mark is three parts: the big character, the two small ones at its lower
// right, and the signature underneath. The big character is the largest shape,
// the signature is everything in the bottom sixth of the height.
function nameParts(shapes, box) {
  const largest = shapes.reduce((best, shape) => (shape.area > best.area ? shape : best));
  return new Map(
    shapes.map((shape) => {
      const name = shape === largest ? 'monogram' : shape.top > box.height * 0.83 ? 'signature' : 'given';
      return [shape.id, name];
    }),
  );
}

// ---------------------------------------------------------------- outline

// The outline of one part's ink as a single path with its holes, in pixels of
// the crop from its top-left corner.
function traceOutline(ink, box, labels, names, name) {
  const { width, height } = box;
  const image = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  for (let i = 0; i < ink.length; i++) {
    const black = ink[i] && names.get(labels[i]) === name ? 0 : 255;
    image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = black;
    image.data[i * 4 + 3] = 255;
  }
  const traced = ImageTracer.imagedataToTracedata(image, TRACE);
  const options = ImageTracer.checkoptions(TRACE);
  // The first layer is the black of the ink. Its other paths are the holes of
  // these, which the path strings take in already.
  const layer = traced.layers[0];
  const paths = layer
    .map((_, index) => (layer[index].isholepath ? '' : ImageTracer.svgpathstring(traced, 0, index, options)))
    .filter(Boolean)
    .map((tag) => / d="([^"]+)"/.exec(tag)[1]);
  // Image pixels are SVG units already: both count y downwards from the top.
  return paths.map(compact).join('');
}

// The tracer's coordinates to one decimal, without the spaces.
function compact(d) {
  return d.replace(/([MLQ])\s*((?:-?[\d.]+\s+-?[\d.]+\s*)+)/g, (_, command, numbers) => {
    const pairs = numbers.trim().split(/\s+/).map(Number).map((value) => round(value));
    return `${command}${pairs.join(' ')}`;
  });
}

const bounds = (d) => {
  const numbers = d.match(/-?[\d.]+/g).map(Number);
  const xs = [];
  const ys = [];
  for (let i = 0; i < numbers.length; i += 2) {
    xs.push(numbers[i]);
    ys.push(numbers[i + 1]);
  }
  const [left, top] = [Math.floor(Math.min(...xs)), Math.floor(Math.min(...ys))];
  return [left, top, Math.ceil(Math.max(...xs)) + 1 - left, Math.ceil(Math.max(...ys)) + 1 - top];
};

// ---------------------------------------------------------------- strokes

// Zhang–Suen thinning: peels each stroke down to a line through its middle.
function thin(image, width, height) {  const at = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : image[y * width + x]);
  let peeled = true;
  while (peeled) {
    peeled = false;
    for (let step = 0; step < 2; step++) {
      const remove = [];
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          if (!at(x, y)) continue;
          const ring = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)];
          const around = ring.reduce((sum, value) => sum + value, 0);
          if (around < 2 || around > 6) continue;
          let turns = 0;
          for (let i = 0; i < 8; i++) if (!ring[i] && ring[(i + 1) % 8]) turns++;
          if (turns !== 1) continue;
          const [north, northEast, east, southEast, south, southWest, west] = ring;
          const keeps =
            step === 0 ? north * east * south !== 0 || east * south * west !== 0 : north * east * west !== 0 || north * south * west !== 0;
          if (!keeps) remove.push(y * width + x);
        }
      }
      for (const i of remove) image[i] = 0;
      if (remove.length) peeled = true;
    }
  }
  return image;
}

// Thinning leaves a line two pixels wide wherever a stroke is an even number
// of pixels across. Take away every pixel whose neighbours stay joined
// without it, and only a line one pixel wide is left.
function single(lines, width, height) {
  const around = (x, y) => {
    const out = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && x + dx >= 0 && y + dy >= 0 && x + dx < width && y + dy < height && lines[(y + dy) * width + x + dx]) out.push([x + dx, y + dy]);
    return out;
  };
  let took = true;
  while (took) {
    took = false;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (!lines[y * width + x]) continue;
        const neighbours = around(x, y);
        // An end has one neighbour, and keeps it.
        if (neighbours.length < 2) continue;
        const reached = new Set([neighbours[0].join()]);
        const queue = [neighbours[0]];
        while (queue.length) {
          const [px, py] = queue.pop();
          for (const point of neighbours) {
            const key = point.join();
            if (!reached.has(key) && Math.abs(point[0] - px) <= 1 && Math.abs(point[1] - py) <= 1) {
              reached.add(key);
              queue.push(point);
            }
          }
        }
        if (reached.size === neighbours.length) {
          lines[y * width + x] = 0;
          took = true;
        }
      }
    }
  }
  return lines;
}

// From every ink pixel to the nearest gap: half the width of the stroke there.
function distances(ink, width, height) {
  const far = 1e6;
  const out = new Float32Array(ink.length);
  for (let i = 0; i < ink.length; i++) out[i] = ink[i] ? far : 0;
  const diagonal = Math.SQRT2;
  const near = (value, cost) => Math.min(value + cost, far);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!out[i]) continue;
      out[i] = Math.min(
        out[i],
        x ? near(out[i - 1], 1) : far,
        y ? near(out[i - width], 1) : far,
        x && y ? near(out[i - width - 1], diagonal) : far,
        x < width - 1 && y ? near(out[i - width + 1], diagonal) : far,
      );
    }
  }
  for (let y = height - 1; y >= 0; y--) {
    for (let x = width - 1; x >= 0; x--) {
      const i = y * width + x;
      if (!out[i]) continue;
      out[i] = Math.min(
        out[i],
        x < width - 1 ? near(out[i + 1], 1) : far,
        y < height - 1 ? near(out[i + width], 1) : far,
        x < width - 1 && y < height - 1 ? near(out[i + width + 1], diagonal) : far,
        x && y < height - 1 ? near(out[i + width - 1], diagonal) : far,
      );
    }
  }
  return out;
}

// Of the pixels around one of the skeleton, those it is joined to. A diagonal
// join only counts through a gap, so a corner is a corner and not a fork.
function joined(lines, width, height, x, y) {
  const at = (dx, dy) => (x + dx >= 0 && y + dy >= 0 && x + dx < width && y + dy < height && lines[(y + dy) * width + x + dx] ? 1 : 0);
  const out = [];
  if (at(0, -1)) out.push([x, y - 1]);
  if (at(1, 0)) out.push([x + 1, y]);
  if (at(0, 1)) out.push([x, y + 1]);
  if (at(-1, 0)) out.push([x - 1, y]);
  if (at(1, -1) && !at(1, 0) && !at(0, -1)) out.push([x + 1, y - 1]);
  if (at(1, 1) && !at(1, 0) && !at(0, 1)) out.push([x + 1, y + 1]);
  if (at(-1, 1) && !at(-1, 0) && !at(0, 1)) out.push([x - 1, y + 1]);
  if (at(-1, -1) && !at(-1, 0) && !at(0, -1)) out.push([x - 1, y - 1]);
  return out;
}

// Cuts the skeleton where strokes meet or end, and lists the pieces.
function pieces(lines, width, height) {
  const degree = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (lines[y * width + x]) degree[y * width + x] = joined(lines, width, height, x, y).length;
  const joint = (i) => degree[i] !== 2;
  const key = (a, b) => Math.min(a, b) * width * height + Math.max(a, b);
  const walked = new Set();
  const out = [];
  const walk = (start, next) => {
    const points = [start, next];
    walked.add(key(start, next));
    let from = start;
    let at = next;
    while (!joint(at)) {
      const x = at % width;
      const y = (at - x) / width;
      const onward = joined(lines, width, height, x, y).map(([nx, ny]) => ny * width + nx).find((n) => n !== from);
      if (onward === undefined) break;
      walked.add(key(at, onward));
      points.push(onward);
      from = at;
      at = onward;
      if (at === start) return { points, loop: true };
    }
    return { points, loop: false };
  };
  // Every walk sets out from a meeting point or an end. Starting from a
  // pixel in the middle of a stroke would cut the stroke to pieces.
  const starts = [];
  for (let i = 0; i < lines.length; i++) if (lines[i] && degree[i] !== 2) starts.push(i);
  for (const i of starts) {
    const x = i % width;
    const y = (i - x) / width;
    for (const [nx, ny] of joined(lines, width, height, x, y)) {
      const n = ny * width + nx;
      if (!walked.has(key(i, n))) out.push(walk(i, n));
    }
  }
  // What is left unwalked can only be a closed ring, which has neither.
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i] || degree[i] !== 2) continue;
    const [nx, ny] = joined(lines, width, height, i % width, Math.floor(i / width))[0];
    const n = ny * width + nx;
    if (!walked.has(key(i, n))) out.push(walk(i, n));
  }
  for (const piece of out) piece.length = lengthOf(piece.points.map((p) => [p % width, Math.floor(p / width)]));
  return out;
}

const lengthOf = (points) => {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return total;
};

// Drops short dead ends: the roughness of a brush edge, not a stroke.
function tidy(pieces) {
  let kept = pieces;
  for (;;) {
    const ends = new Map();
    for (const piece of kept) {
      if (piece.loop) continue;
      for (const end of [piece.points[0], piece.points.at(-1)]) ends.set(end, (ends.get(end) ?? 0) + 1);
    }
    const next = kept.filter((piece) => !(piece.length < SHORT && !piece.loop && (ends.get(piece.points[0]) === 1 || ends.get(piece.points.at(-1)) === 1)));
    if (next.length === kept.length) return kept;
    kept = next;
  }
}

// Joins the pieces into strokes. Where pieces meet, two of them continue one
// another when they leave the meeting point in opposite directions.
function join(pieces, width) {
  let strokes = pieces.map((piece) => ({ points: [...piece.points], loop: piece.loop }));
  for (;;) {
    const at = new Map();
    strokes.forEach((stroke, index) => {
      if (stroke.loop) return;
      for (const side of [0, 1]) {
        const end = side ? stroke.points.at(-1) : stroke.points[0];
        if (!at.has(end)) at.set(end, []);
        at.get(end).push({ index, side });
      }
    });
    // The direction a stroke leaves the end it is attached to.
    const leaves = (stroke, side) => {
      const n = stroke.points.length;
      const from = side ? n - 1 : 0;
      const to = side ? Math.max(0, n - 6) : Math.min(n - 1, 5);
      const [ax, ay] = [stroke.points[from] % width, Math.floor(stroke.points[from] / width)];
      const [bx, by] = [stroke.points[to] % width, Math.floor(stroke.points[to] / width)];
      const norm = Math.hypot(bx - ax, by - ay) || 1;
      return [(bx - ax) / norm, (by - ay) / norm];
    };
    let pair = null;
    for (const [end, ends] of at) {
      if (ends.length === 2 && ends[0].index !== ends[1].index) {
        pair = ends;
        break;
      }
      let best = 0;
      for (let a = 0; a < ends.length; a++) {
        for (let b = a + 1; b < ends.length; b++) {
          if (ends[a].index === ends[b].index) continue;
          const [ux, uy] = leaves(strokes[ends[a].index], ends[a].side);
          const [vx, vy] = leaves(strokes[ends[b].index], ends[b].side);
          const dot = ux * vx + uy * vy;
          if (dot < STRAIGHT && dot < best) {
            best = dot;
            pair = [ends[a], ends[b]];
          }
        }
      }
      if (pair) break;
    }
    if (!pair) return strokes;
    // First ends at the meeting point; second starts from it.
    const first = [...strokes[pair[0].index].points];
    if (pair[0].side === 0) first.reverse();
    const second = [...strokes[pair[1].index].points];
    if (pair[1].side === 1) second.reverse();
    const points = [...first, ...second.slice(1)];
    const merged = { points, loop: points[0] === points.at(-1) };
    strokes = strokes.filter((_, index) => index !== pair[0].index && index !== pair[1].index);
    strokes.push(merged);
  }
}

// Ramer–Douglas–Peucker: the fewest points that stay within `by` of the line.
function simplify(points, by) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop();
    const [ax, ay] = points[from];
    const [bx, by_] = points[to];
    const norm = Math.hypot(bx - ax, by_ - ay) || 1;
    let far = 0;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const d = Math.abs((by_ - ay) * (points[i][0] - ax) - (bx - ax) * (points[i][1] - ay)) / norm;
      if (d > far) {
        far = d;
        at = i;
      }
    }
    if (far > by) {
      keep[at] = 1;
      stack.push([from, at], [at, to]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

// Every stroke of one part: its points in pixels of the crop (y downwards, as
// in the image) with the width of the ink at each, and which shape it is of.
function findStrokes(part, ink, labels, names, box) {
  const { width, height } = box;
  const half = { width: Math.ceil(width / 2), height: Math.ceil(height / 2) };
  const down = new Uint8Array(half.width * half.height);
  for (let y = 0; y < half.height; y++) {
    for (let x = 0; x < half.width; x++) {
      let solid = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const px = 2 * x + dx;
        const py = 2 * y + dy;
        if (px < width && py < height && ink[py * width + px] && names.get(labels[py * width + px]) === part) solid++;
      }
      down[y * half.width + x] = solid >= 2 ? 1 : 0;
    }
  }
  const reach = distances(down, half.width, half.height);
  const found = join(tidy(pieces(single(thin(down, half.width, half.height), half.width, half.height), half.width, half.height)), half.width);
  const at = ([x, y]) => Math.min(half.height - 1, Math.floor(y / 2)) * half.width + Math.min(half.width - 1, Math.floor(x / 2));

  return found
    .map((piece) => {
      const xy = piece.points.map((p) => [2 * (p % half.width) + 1, 2 * Math.floor(p / half.width) + 1]);
      return {
        points: piece.loop ? simplifyRing(xy, 1.6) : simplify(xy, 1.6),
        // 4 = half resolution, and half width, at once.
        widths: [],
        shape: 0,
        length: 0,
      };
    })
    .map((stroke) => ({
      ...stroke,
      widths: stroke.points.map((point) => 4 * reach[at(point)]),
      shape: labels[Math.min(height - 1, stroke.points[0][1]) * width + Math.min(width - 1, stroke.points[0][0])],
      length: lengthOf(stroke.points),
    }))
    // A ring can collapse to no length at all; there is nothing to write.
    .filter((stroke) => stroke.points.length > 1 && stroke.length >= 2);
}

// A ring has no two ends to span, so it is simplified as two arcs: from its
// top round to the point farthest from it, then back to the top.
function simplifyRing(ring, by) {
  const closed = ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1] ? ring.slice(0, -1) : ring;
  let top = 0;
  closed.forEach((point, i) => {
    if (point[1] < closed[top][1]) top = i;
  });
  let open = [...closed.slice(top), ...closed.slice(0, top)];
  // It runs to the right of its top, as a stroke would be written.
  if (open[1][0] < open.at(-1)[0]) open.reverse();
  let far = 0;
  const fromTop = (point) => Math.hypot(point[0] - open[0][0], point[1] - open[0][1]);
  open.forEach((point, i) => {
    if (fromTop(point) > fromTop(open[far])) far = i;
  });
  return [...simplify(open.slice(0, far + 1), by), ...simplify([...open.slice(far), open[0]], by).slice(1)];
}

// Top to bottom when a stroke runs more upright than across; else left to right.
function orient(stroke) {
  const [ax, ay] = stroke.points[0];
  const [bx, by] = stroke.points.at(-1);
  const backwards = Math.abs(by - ay) >= Math.abs(bx - ax) ? by < ay : bx < ax;
  if (backwards) {
    stroke.points.reverse();
    stroke.widths.reverse();
  }
  return stroke;
}

const startX = (stroke) => stroke.points[0][0];
const startY = (stroke) => stroke.points[0][1];

function putInOrder(part, strokes, report) {
  const ordered = strokes.map(orient);
  if (part === 'monogram') {
    // The strokes named in MONOGRAM come first, matched by both ends so shared
    // junctions stay unambiguous and each stroke runs in the direction given.
    const named = MONOGRAM.map(([[sx, sy], [ex, ey]]) => {
      let best = null;
      for (const stroke of ordered) {
        if (stroke.taken) continue;
        const first = stroke.points[0];
        const last = stroke.points.at(-1);
        const forward = Math.hypot(first[0] - sx, first[1] - sy) + Math.hypot(last[0] - ex, last[1] - ey);
        const reverse = Math.hypot(last[0] - sx, last[1] - sy) + Math.hypot(first[0] - ex, first[1] - ey);
        const [flip, d] = reverse < forward ? [true, reverse] : [false, forward];
        if (!best || d < best.d) best = { stroke, reverse: flip, d };
      }
      if (!best) throw new Error(`no stroke left for (${sx},${sy}) -> (${ex},${ey})`);
      best.stroke.taken = true;
      if (best.reverse) {
        best.stroke.points.reverse();
        best.stroke.widths.reverse();
      }
      report.push(`stroke ${report.length + 1} matched within ${Math.round(best.d)} px`);
      return best.stroke;
    });
    return [...named, ...ordered.filter((stroke) => !stroke.taken).sort((a, b) => startY(a) - startY(b) || startX(a) - startX(b))];
  }
  // The signature runs left to right. The small characters do too, one after
  // the other, and top to bottom within each.
  ordered.sort((a, b) => startX(a) - startX(b) || startY(a) - startY(b));
  if (part === 'given') {
    const centres = new Map();
    for (const shape of new Set(ordered.map((stroke) => stroke.shape))) {
      const xs = ordered.filter((stroke) => stroke.shape === shape).flatMap((stroke) => stroke.points.map(([x]) => x));
      centres.set(shape, xs.reduce((sum, x) => sum + x, 0) / xs.length);
    }
    const least = Math.min(...centres.values());
    ordered.sort((a, b) => Math.floor((centres.get(a.shape) - least) / 150) - Math.floor((centres.get(b.shape) - least) / 150) || startY(a) - startY(b) || startX(a) - startX(b));
  }
  return ordered;
}

// Cuts a stroke where its width changes, so that each run is one line of even
// width, and times the runs: a pen moving at a steady speed along the stroke.
function write(stroke, from, to) {
  const { points, widths } = stroke;
  const runs = [];
  let start = 0;
  while (start < points.length - 1) {
    const base = widths[start];
    let end = start + 1;
    let widest = Math.max(base, widths[end]);
    while (end + 1 < points.length && widths[end + 1] <= base * (1 + TOLERANCE) && widths[end + 1] >= base * (1 - TOLERANCE)) {
      end++;
      widest = Math.max(widest, widths[end]);
    }
    runs.push({ start, end, width: widest, length: lengthOf(points.slice(start, end + 1)) });
    start = end;
  }
  const total = stroke.length || 1;
  let at = from;
  return runs.map((run) => {
    const begin = at;
    at = Math.min(to, at + ((to - from) * run.length) / total);
    return {
      d: points
        .slice(run.start, run.end + 1)
        .map(([x, y], i) => `${i ? 'L' : 'M'}${round(x)} ${round(y)}`)
        .join(''),
      width: Math.max(4, round(run.width * PEN)),
      from: begin,
      to: at,
    };
  });
}

// ---------------------------------------------------------------- writing out

const penOf = (stroke) => `<path d="${stroke.d}" stroke-width="${stroke.width}" pathLength="1" style="--from:${stroke.from};--to:${stroke.to}"/>`;

// The mark as one file that writes itself, for anywhere an image can go.
function standalone(data) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${data.width} ${data.height}" width="${data.width}" height="${data.height}">
<style>
.pen path{fill:none;stroke:#fff;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1.05;animation:write max(1ms,(var(--to) - var(--from))*${data.seconds}s) linear calc(var(--from)*${data.seconds}s) both}
.ink path{fill:#ededee}
@media (prefers-color-scheme:light){.ink path{fill:#15161a}}
@media (prefers-reduced-motion:reduce){.pen path{animation:none}}
@keyframes write{0%{stroke-dashoffset:1.05;stroke-opacity:0}0.01%{stroke-opacity:1}100%{stroke-dashoffset:0;stroke-opacity:1}}
</style>
<defs><mask id="pen" maskUnits="userSpaceOnUse" x="0" y="0" width="${data.width}" height="${data.height}"><rect width="${data.width}" height="${data.height}"/><g class="pen">${data.parts.map((part) => part.strokes.map(penOf).join('')).join('')}</g></mask></defs>
<g class="ink" mask="url(#pen)">${data.parts.map((part) => `<path d="${part.outline}"/>`).join('')}</g>
</svg>
`;
}

// ---------------------------------------------------------------- site icons

// The monogram centred on a square tile, as tall as `fill` of the side and,
// where `bold` is given, drawn with a stroke that wide around the ink. With
// `size`, the drawing carries that width and height in pixels, to be rendered.
function tile(data, { radius, fill, bold = 0, size }) {
  const { box: [bx, by, bw, bh], outline } = data.parts.find((part) => part.id === 'monogram');
  const { side, ground, ink } = ICON;
  const scale = (side * fill) / bh;
  const x = round((side - bw * scale) / 2 - bx * scale, 2);
  const y = round((side * (1 - fill)) / 2 - by * scale, 2);
  const pixels = size ? ` width="${size}" height="${size}"` : '';
  const stroke = bold ? ` stroke="${ink}" stroke-width="${round(bold / scale, 1)}" stroke-linejoin="round"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}"${pixels}><rect width="${side}" height="${side}" rx="${round(side * radius, 2)}" fill="${ground}"/><path transform="translate(${x} ${y}) scale(${round(scale, 4)})" d="${outline}" fill="${ink}"${stroke}/></svg>`;
}

// A line drawing, so it is drawn at the size it is needed, never scaled from
// another.
async function raster(svg, size) {
  const { data, info } = await sharp(Buffer.from(svg)).png().toBuffer({ resolveWithObject: true });
  if (info.width !== size || info.height !== size) throw new Error(`an icon came out ${info.width} by ${info.height} pixels, not ${size}`);
  return data;
}

const tabTile = (data, size) => tile(data, { radius: ICON.corner, fill: ICON.fill.tab, bold: ICON.bold, size });

const tabIcons = (data) =>
  Promise.all(
    ICON.sizes.map(async (size) => ({
      size,
      png: await raster(tabTile(data, size), size),
    })),
  );

// A .ico of PNG images: a six-byte header, an entry of sixteen bytes per
// image, then the images. Every browser of today reads PNG inside an .ico.
function ico(images) {
  const directory = Buffer.alloc(6 + 16 * images.length);
  directory.writeUInt16LE(1, 2); // an icon, not a cursor
  directory.writeUInt16LE(images.length, 4);
  let offset = directory.length;
  images.forEach(({ size, png }, i) => {
    const entry = 6 + 16 * i;
    directory.writeUInt8(size, entry);
    directory.writeUInt8(size, entry + 1);
    directory.writeUInt16LE(1, entry + 4); // one colour plane
    directory.writeUInt16LE(32, entry + 6); // bits per pixel
    directory.writeUInt32LE(png.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([directory, ...images.map((image) => image.png)]);
}

// Writes the site icons: the SVG for browsers that take it, the .ico for the
// rest and for anything that looks for /favicon.ico without being told, and
// the PNG that iOS puts on a home screen. Returns each file's size in bytes.
async function writeIcons(data) {
  const files = [
    // With its own size in the file: some readers take an image that has only
    // a viewBox as having none.
    [TARGET.icon, Buffer.from(tabTile(data, ICON.side))],
    [TARGET.favicon, ico(await tabIcons(data))],
    [TARGET.appleIcon, await raster(tile(data, { radius: 0, fill: ICON.fill.apple, size: ICON.apple }), ICON.apple)],
  ];
  const sizes = {};
  for (const [file, content] of files) {
    await writeFile(file, content);
    sizes[path.basename(file)] = content.length;
  }
  return sizes;
}

async function main() {
  const started = Date.now();
  const { box, ink } = await readInk();
  const { labels, shapes } = findShapes(ink, box);
  const names = nameParts(shapes, box);
  if ([...new Set(names.values())].sort().join() !== 'given,monogram,signature') throw new Error('could not find the three parts of the mark in public/logo.png');

  const notes = [];
  const strokes = {};
  for (const name of ORDER) strokes[name] = putInOrder(name, findStrokes(name, ink, labels, names, box), notes);

  // Each part has its share of the time, and each stroke a slice of that by
  // its length, with a lift of the brush between strokes.
  let at = 0;
  const written = {};
  const ends = {};
  for (const name of ORDER) {
    const list = strokes[name];
    const total = list.reduce((sum, stroke) => sum + stroke.length, 0) || 1;
    const time = SECONDS * SHARE[name] - LIFT * (list.length - 1);
    let start = at;
    written[name] = list.flatMap((stroke) => {
      const from = start;
      start = from + (time * stroke.length) / total + LIFT;
      return write(stroke, from, start - LIFT);
    });
    at = start;
    ends[name] = start - LIFT;
  }
  const seconds = round(at - LIFT, 2);
  const share = (run) => ({ d: run.d, width: run.width, from: round(run.from / seconds, 4), to: round(run.to / seconds, 4) });

  const parts = [];
  for (const name of ORDER) {
    parts.push({ id: name, box: [0, 0, box.width, box.height], outline: await traceOutline(ink, box, labels, names, name), strokes: written[name].map(share) });
  }
  const data = { width: box.width, height: box.height, seconds, parts };

  // Nothing may stay invisible: wherever the strokes left ink uncovered, the
  // pen touches it once, at the end of its part. Checked against a rendering
  // of the result, not against the lines themselves.
  for (let pass = 0; pass < 4; pass++) {
    const gaps = await uncovered(data, box, labels);
    if (gaps.length === 0) break;
    if (pass === 3) throw new Error(`${gaps.length} patches of ink would never be uncovered`);
    for (const gap of gaps) {
      // A speck on the edge of the ink can fall just outside its shape. Then
      // it belongs to whatever part sits there: the signature in the bottom
      // sixth, the small characters above its right-hand side.
      const part = names.get(gap.shape) ?? (gap.y > box.height * 0.83 ? 'signature' : gap.y > box.height * 0.7 && gap.x > box.width * 0.6 ? 'given' : 'monogram');
      const dot = { d: `M${round(gap.x)} ${round(gap.y)}L${round(gap.x + 1)} ${round(gap.y)}`, width: Math.max(gap.width, gap.height) + 8, from: ends[part], to: ends[part] };
      written[part].push(dot);
      parts.find((candidate) => candidate.id === part).strokes.push(share(dot));
      notes.push(`a touch of the pen at (${Math.round(gap.x)}, ${Math.round(gap.y)}) covers ${gap.area} px of ink the strokes of the ${part} missed`);
    }
  }
  for (const part of parts) part.box = bounds(part.outline);
  if (/NaN|undefined/.test(JSON.stringify(data))) throw new Error('a coordinate could not be worked out');

  await writeFile(TARGET.paths, `${JSON.stringify(data)}\n`);
  await writeFile(TARGET.standalone, standalone(data));
  const icons = await writeIcons(data);
  for (const note of notes) console.log(`logo: ${note}`);
  console.log(`logo: icons — ${Object.entries(icons).map(([name, bytes]) => `${name} ${(bytes / 1024).toFixed(1)} KB`).join(', ')}`);
  console.log(
    `logo: ${parts.map((part) => `${part.id} ${strokes[part.id].length} strokes, ${part.strokes.length} lines`).join('; ')} — written in ${seconds} s, ${(JSON.stringify(data).length / 1024).toFixed(1)} KB, ${Date.now() - started} ms`,
  );
  if (inspect) await check(data, strokes, box, labels);
}

// ---------------------------------------------------------------- coverage

// Draws `body` over black and returns one byte per pixel of the crop.
async function shade(body, box) {
  const { data, info } = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${box.width}" height="${box.height}">${body}</svg>`))
    .flatten({ background: '#000' })
    .toColorspace('b-w')
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.channels !== 1) throw new Error(`expected one channel, got ${info.channels}`);
  return data;
}

const penBody = (data) => `<g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">${data.parts.flatMap((part) => part.strokes.map((s) => `<path d="${s.d}" stroke-width="${s.width}"/>`)).join('')}</g>`;
const inkBody = (data) => data.parts.map((part) => `<path d="${part.outline}" fill="#fff"/>`).join('');

// Islands of ink the pen never reaches, which would stay invisible. Each is
// its area, its middle and the shape it lies on, in pixels of the crop.
async function uncovered(data, box, labels) {
  const [pen, ink] = [await shade(penBody(data), box), await shade(inkBody(data), box)];
  const seen = new Uint8Array(box.width * box.height);
  const gaps = [];
  const stack = [];
  for (let start = 0; start < ink.length; start++) {
    if (ink[start] <= 127 || pen[start] > 127 || seen[start]) continue;
    const gap = { area: 0, x: 0, y: 0, left: box.width, right: 0, top: box.height, bottom: 0, shapes: new Map() };
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop();
      const x = i % box.width;
      const y = (i - x) / box.width;
      gap.area++;
      gap.x += x;
      gap.y += y;
      gap.left = Math.min(gap.left, x);
      gap.right = Math.max(gap.right, x);
      gap.top = Math.min(gap.top, y);
      gap.bottom = Math.max(gap.bottom, y);
      if (labels[i]) gap.shapes.set(labels[i], (gap.shapes.get(labels[i]) ?? 0) + 1);
      for (const n of [x ? i - 1 : -1, x < box.width - 1 ? i + 1 : -1, y ? i - box.width : -1, y < box.height - 1 ? i + box.width : -1]) {
        if (n >= 0 && ink[n] > 127 && pen[n] <= 127 && !seen[n]) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
    const shape = [...gap.shapes.keys()].sort((a, b) => gap.shapes.get(b) - gap.shapes.get(a))[0] ?? 0;
    gaps.push({ area: gap.area, x: gap.x / gap.area, y: gap.y / gap.area, width: gap.right - gap.left + 1, height: gap.bottom - gap.top + 1, shape });
  }
  // A speck of a pixel or two is the rounding of an edge, not a gap.
  return gaps.filter((gap) => gap.area >= 12).sort((a, b) => b.area - a.area);
}

const inkCount = async (data, box) => (await shade(inkBody(data), box)).filter((value) => value > 127).length;

// Paper the pen covers that is not ink: it should be little, or strokes near
// each other appear before their turn.
async function spillage(data, box) {
  const [pen, ink] = [await shade(penBody(data), box), await shade(inkBody(data), box)];
  let spilt = 0;
  for (let i = 0; i < pen.length; i++) if (pen[i] > 127 && ink[i] <= 127) spilt++;
  return spilt;
}

// For checking: the strokes over the ink, the pen against the ink, and the
// writing frame by frame.
async function check(data, strokes, box, labels) {
  await mkdir(SCRATCH, { recursive: true });
  const { width, height } = box;
  const hue = { monogram: 8, given: 190, signature: 130 };

  let overlay = '';
  for (const name of ORDER) {
    const list = strokes[name];
    list.forEach((stroke, i) => {
      const line = stroke.points.map(([x, y], j) => `${j ? 'L' : 'M'}${x} ${y}`).join('');
      overlay += `<path d="${line}" fill="none" stroke="hsl(${hue[name]} 95% 60%)" stroke-width="2"/>`;
      const [sx, sy] = stroke.points[0];
      overlay += `<circle cx="${sx}" cy="${sy}" r="8" fill="hsl(${hue[name]} 95% 60%)"/>`;
      overlay += `<text x="${sx + 11}" y="${sy + 6}" font-size="20" font-family="sans-serif" fill="hsl(${hue[name]} 95% 72%)">${i + 1}</text>`;
    });
    console.log(`\n${name}: ${list.length} strokes`);
    list.forEach((stroke, i) => {
      const [sx, sy] = stroke.points[0];
      const [ex, ey] = stroke.points.at(-1);
      const mean = stroke.widths.reduce((sum, value) => sum + value, 0) / stroke.widths.length;
      console.log(`  ${String(i + 1).padStart(2)}  (${Math.round(sx)},${Math.round(sy)}) to (${Math.round(ex)},${Math.round(ey)})   length ${Math.round(stroke.length)}, width ~${Math.round(mean)}`);
    });
  }
  const svg = (body) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${body}</svg>`);
  const inkLayer = await sharp(svg(`<rect width="100%" height="100%" fill="#0b0c0e"/>${data.parts.map((part) => `<path d="${part.outline}" fill="#4a4d55"/>`).join('')}`))
    .png()
    .toBuffer();
  const lines = await sharp(svg(overlay)).png().toBuffer();
  await sharp(inkLayer).composite([{ input: lines }]).png().toFile(path.join(SCRATCH, 'strokes.png'));

  // Does the pen uncover all of the ink, once it has passed?
  const gaps = await uncovered(data, box, labels);
  const total = await inkCount(data, box);
  const spilt = await spillage(data, box);
  console.log(`\nthe pen uncovers ${gaps.reduce((sum, gap) => sum + gap.area, 0)} ink pixels not at all, of ${total}, and strays onto ${Math.round((100 * spilt) / total)}% as much again outside the ink`);
  for (const gap of gaps.slice(0, 12)) console.log(`   uncovered: ${gap.area} px at (${Math.round(gap.x)}, ${Math.round(gap.y)}), ${gap.width} by ${gap.height}`);

  // The writing, frame by frame.
  const frames = 12;
  const cells = [];
  for (let f = 0; f <= frames; f++) {
    const time = f / frames;
    const pens = data.parts.flatMap((part) =>
      part.strokes.map((stroke) => {
        // A touch of the pen (see the patching above) has no length of time: it is simply there from its moment.
        const shown = stroke.to > stroke.from ? Math.max(0, Math.min(1, (time - stroke.from) / (stroke.to - stroke.from))) : time >= stroke.from ? 1 : 0;
        return shown <= 0 ? '' : `<path d="${stroke.d}" stroke-width="${stroke.width}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="${round(1 - shown, 3)}"/>`;
      }),
    );
    const frame = svg(
      `<defs><mask id="pen"><rect width="100%" height="100%" fill="#000"/><g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">${pens.join('')}</g></mask></defs><rect width="100%" height="100%" fill="#0b0c0e"/>${data.parts.map((part) => `<path d="${part.outline}" fill="#ededee" mask="url(#pen)"/>`).join('')}`,
    );
    const rendered = sharp(frame).resize({ height: 460 }).png().toBuffer();
    cells.push(await rendered.catch(async (error) => {
      await writeFile(path.join(SCRATCH, 'frame-error.svg'), frame.toString());
      const at = Number(/column (\d+)/.exec(error.message)?.[1] ?? 0);
      throw new Error(`frame ${f} would not render: ${error.message.split(':')[0]} — near "${frame.toString().slice(Math.max(0, at - 160), at + 60)}"`);
    }));
  }
  const first = await sharp(cells[0]).metadata();
  await sharp({ create: { width: cells.length * (first.width + 8), height: first.height, channels: 3, background: '#3a3d44' } })
    .composite(cells.map((input, i) => ({ input, left: i * (first.width + 8), top: 0 })))
    .png()
    .toFile(path.join(SCRATCH, 'frames.png'));

  // The tab icons as a browser shows them: at eight times their pixels, first
  // smoothed as the eye reads them and then as they are, each on a white tab,
  // a pale strip and two dark strips.
  const zoom = 8;
  const gap = 16;
  const icons = await tabIcons(data);
  const bars = ['#ffffff', '#dee1e6', '#202124', '#2b2a33'];
  const lefts = icons.map((_, i) => icons.slice(0, i).reduce((x, { size }) => x + size * zoom + gap, gap));
  const row = lefts.at(-1) + icons.at(-1).size * zoom + gap;
  const strips = [];
  for (const kernel of ['lanczos3', 'nearest']) {
    const column = [];
    for (const bar of bars) {
      const shown = await Promise.all(icons.map(({ size, png }) => sharp(png).resize(size * zoom, size * zoom, { kernel }).png().toBuffer()));
      column.push(
        await sharp({ create: { width: row, height: 48 * zoom, channels: 3, background: bar } })
          .composite(shown.map((input, i) => ({ input, left: lefts[i], top: ((48 - icons[i].size) * zoom) / 2 })))
          .png()
          .toBuffer(),
      );
    }
    strips.push(column);
  }
  const tall = 48 * zoom + 4;
  await sharp({ create: { width: 2 * row + 4, height: bars.length * tall, channels: 3, background: '#808080' } })
    .composite(strips.flatMap((column, c) => column.map((input, r) => ({ input, left: c * (row + 4), top: r * tall }))))
    .png()
    .toFile(path.join(SCRATCH, 'icons.png'));
  console.log(`written to ${SCRATCH}: strokes.png, frames.png, icons.png`);
}

main().catch((error) => {
  console.error(`logo: ${error.message}`);
  process.exit(1);
});
