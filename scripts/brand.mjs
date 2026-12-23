// The Nordic Digital Apps logo (Marco 23.12), one source: assets/brand/logo-icon.svg (the icon on its dark background)
// and assets/brand/logo-mark-light.svg / logo-mark-dark.svg (the mark without a background, for the top menu).
// From the icon this writes, through scripts/build-pages.mjs (so `--check` stops a stale file):
// - favicon.svg (the icon), favicon.ico (16, 32, 48), apple-touch-icon.png (180),
// - assets/brand/icon-192.png and icon-512.png (the web manifest), assets/brand/og-image.png (1200×630, shared links).
// The PNGs are drawn here without any image tool: the icon is only a background, round-capped lines and circles, so a
// pixel's colour is the share of 4×4 samples inside each shape. Anything else in the SVG stops the build.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export const BRAND_DIR = 'assets/brand';
const ICON = `${BRAND_DIR}/logo-icon.svg`;
const SAMPLES = 4;

const attr = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
const num = (tag, name, fallback) => {
  const v = attr(tag, name);
  return v === undefined ? fallback : Number(v);
};
const rgb = (hex) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex ?? '');
  if (!m) throw new Error(`${ICON}: colour ${hex} is not #RRGGBB`);
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
};

/** The icon's shapes in its own coordinates: { viewBox, background, shapes: [{ kind, color, opacity, … }] }. */
export function parseIcon(svg) {
  const viewBox = attr(/<svg[^>]*>/.exec(svg)[0], 'viewBox').split(/\s+/).map(Number);
  const shapes = [];
  let background = null;
  let dx = 0;
  let dy = 0;
  for (const [tag, name] of svg.matchAll(/<\/?(\w+)[^>]*>/g)) {
    if (tag.startsWith('</')) {
      if (name === 'g') [dx, dy] = [0, 0];
      continue;
    }
    const opacity = num(tag, 'opacity', 1);
    if (name === 'svg') continue;
    if (name === 'g') {
      const t = /^translate\(([-\d.]+)[ ,]+([-\d.]+)\)$/.exec(attr(tag, 'transform') ?? 'translate(0 0)');
      if (!t) throw new Error(`${ICON}: only translate() is drawn`);
      [dx, dy] = [Number(t[1]), Number(t[2])];
    } else if (name === 'rect') {
      if (shapes.length || num(tag, 'x', 0) || num(tag, 'y', 0)) throw new Error(`${ICON}: a rect only as the background`);
      background = rgb(attr(tag, 'fill'));
    } else if (name === 'path') {
      const d = attr(tag, 'd');
      if (!/^\s*M[\d\s.LM-]+$/.test(d) || attr(tag, 'fill') !== 'none') throw new Error(`${ICON}: a path only as M/L lines without fill`);
      const points = [...d.matchAll(/([ML])\s*([-\d.]+)[ ,]+([-\d.]+)/g)].map(([, c, x, y]) => ({ move: c === 'M', x: Number(x) + dx, y: Number(y) + dy }));
      const segments = points.slice(1).flatMap((p, i) => (p.move ? [] : [[points[i], p]]));
      shapes.push({ kind: 'lines', segments, r: num(tag, 'stroke-width', 1) / 2, color: rgb(attr(tag, 'stroke')), opacity });
    } else if (name === 'circle') {
      shapes.push({ kind: 'circle', cx: num(tag, 'cx', 0) + dx, cy: num(tag, 'cy', 0) + dy, r: num(tag, 'r', 0), color: rgb(attr(tag, 'fill')), opacity });
    } else {
      throw new Error(`${ICON}: <${name}> is not drawn`);
    }
  }
  if (!background) throw new Error(`${ICON}: no background rect`);
  return { viewBox, background, shapes };
}

const distanceToSegment = (px, py, a, b) => {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(px - a.x - t * vx, py - a.y - t * vy);
};
const inside = (s, x, y) => (s.kind === 'circle' ? Math.hypot(x - s.cx, y - s.cy) <= s.r : s.segments.some(([a, b]) => distanceToSegment(x, y, a, b) <= s.r));
const bounds = (s) =>
  s.kind === 'circle'
    ? [s.cx - s.r, s.cy - s.r, s.cx + s.r, s.cy + s.r]
    : [Math.min(...s.segments.flatMap(([a, b]) => [a.x, b.x])) - s.r, Math.min(...s.segments.flatMap(([a, b]) => [a.y, b.y])) - s.r, Math.max(...s.segments.flatMap(([a, b]) => [a.x, b.x])) + s.r, Math.max(...s.segments.flatMap(([a, b]) => [a.y, b.y])) + s.r];

/** Draws the icon on a width×height canvas of its background colour, its viewBox as a square of `size` px in the middle. */
export function draw(icon, width, height, size = Math.min(width, height)) {
  const [vx, vy, vw] = icon.viewBox;
  const scale = size / vw;
  const ox = (width - size) / 2;
  const oy = (height - size) / 2;
  const px = new Float64Array(width * height * 3);
  for (let i = 0; i < width * height; i++) px.set(icon.background, i * 3);
  for (const s of icon.shapes) {
    const [x0, y0, x1, y1] = bounds(s).map((v, i) => (i % 2 ? (v - vy) * scale + oy : (v - vx) * scale + ox));
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(height, Math.ceil(y1)); y++) {
      for (let x = Math.max(0, Math.floor(x0)); x < Math.min(width, Math.ceil(x1)); x++) {
        let hits = 0;
        for (let sy = 0; sy < SAMPLES; sy++) {
          for (let sx = 0; sx < SAMPLES; sx++) {
            if (inside(s, (x + (sx + 0.5) / SAMPLES - ox) / scale + vx, (y + (sy + 0.5) / SAMPLES - oy) / scale + vy)) hits++;
          }
        }
        const a = (hits / SAMPLES ** 2) * s.opacity;
        if (a) for (let c = 0; c < 3; c++) px[(y * width + x) * 3 + c] += (s.color[c] - px[(y * width + x) * 3 + c]) * a;
      }
    }
  }
  return { width, height, rgb: Uint8Array.from(px, Math.round) };
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};

/** An 8-bit RGB PNG (no filter, deflate level 9: the same bytes every time). */
export function png({ width, height, rgb: pixels }) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) Buffer.from(pixels.subarray(y * width * 3, (y + 1) * width * 3)).copy(raw, y * (width * 3 + 1) + 1);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** A .ico with PNG images inside (every browser and Windows since Vista read them). */
export function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    head[e] = size % 256;
    head[e + 1] = size % 256;
    head.writeUInt16LE(1, e + 4);
    head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(data.length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((x) => x.data)]);
}

export const OG_IMAGE = { path: `${BRAND_DIR}/og-image.png`, width: 1200, height: 630 };

/** Every file made from the icon: published path → content. */
export function brandFiles(root, { name }) {
  const svg = fs.readFileSync(path.join(root, ICON), 'utf8');
  const icon = parseIcon(svg);
  const square = (size) => png(draw(icon, size, size));
  const background = `#${icon.background.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  const manifestIcons = [192, 512].flatMap((size) => ['any', 'maskable'].map((purpose) => ({ src: `/${BRAND_DIR}/icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose })));
  return new Map([
    ['favicon.svg', svg],
    ['favicon.ico', ico([16, 32, 48].map((size) => ({ size, data: square(size) })))],
    ['apple-touch-icon.png', square(180)],
    [`${BRAND_DIR}/icon-192.png`, square(192)],
    [`${BRAND_DIR}/icon-512.png`, square(512)],
    // The mark large in the middle (1.5× the height, so its edges stay clear), so a square crop of the preview keeps it.
    [OG_IMAGE.path, png(draw(icon, OG_IMAGE.width, OG_IMAGE.height, OG_IMAGE.height * 1.5))],
    ['site.webmanifest', `${JSON.stringify({ name, short_name: name, start_url: '/', display: 'browser', background_color: background, theme_color: background, icons: manifestIcons }, null, 2)}\n`],
  ]);
}

/** What every page adds to <head>: the icons, the manifest, and (with an address) what a shared link shows. */
export function brandHead({ origin, name, url, title, description, esc }) {
  const lines = [
    '<link rel="icon" href="/favicon.ico" sizes="48x48">',
    '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">',
    `<meta name="apple-mobile-web-app-title" content="${esc(name)}">`,
  ];
  if (url) {
    lines.push(
      '<meta property="og:type" content="website">',
      `<meta property="og:site_name" content="${esc(name)}">`,
      `<meta property="og:title" content="${title}">`,
      `<meta property="og:description" content="${description}">`,
      `<meta property="og:url" content="${esc(url)}">`,
      `<meta property="og:image" content="${origin}/${OG_IMAGE.path}">`,
      `<meta property="og:image:width" content="${OG_IMAGE.width}">`,
      `<meta property="og:image:height" content="${OG_IMAGE.height}">`,
      '<meta name="twitter:card" content="summary_large_image">',
    );
  }
  return lines.join('\n  ');
}

/** The mark before the name in the top menu: the light file in light mode, the dark file in dark mode. */
export function logoMark() {
  return `<picture class="logo-mark"><source srcset="/${BRAND_DIR}/logo-mark-dark.svg" media="(prefers-color-scheme: dark)"><img src="/${BRAND_DIR}/logo-mark-light.svg" alt="" width="30" height="30"></picture>`;
}
