// The Nordic Digital Apps logo (Marco 23.12): the icons on every page, the mark before the name in every top menu (light
// and dark file, the start of the line in Arabic), and a picture for every shared link.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, root));
const company = JSON.parse(read('data/company.json'));
const pages = fs.readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.html') && !f.startsWith('node_modules') && !f.startsWith('vendor'));

test('every page has the favicon, the home-screen icon and the manifest', () => {
  assert.ok(pages.length > 100);
  for (const page of pages) {
    const html = String(read(page));
    for (const tag of ['href="/favicon.ico"', 'href="/favicon.svg"', 'rel="apple-touch-icon" href="/apple-touch-icon.png"', 'rel="manifest" href="/site.webmanifest"']) assert.ok(html.includes(tag), `${page}: ${tag}`);
  }
});

test('every page with an address has a picture for shared links', () => {
  for (const page of pages.filter((p) => String(read(p)).includes('rel="canonical"') && !String(read(p)).includes('http-equiv="refresh"'))) {
    const html = String(read(page));
    assert.match(html, /<meta property="og:image" content="https:\/\/[^"]+\/assets\/brand\/og-image\.png">/, page);
    assert.match(html, /<meta property="og:title" content="[^"]+">/, page);
  }
});

test('the top menu: the mark (light and dark) before the name, linked to the front page', () => {
  for (const page of pages.filter((p) => String(read(p)).includes('class="logo"'))) {
    const html = String(read(page));
    const logo = /<a class="logo" href="\/[\w-]*"[^>]*>(.*?)<\/a>/.exec(html)?.[1] ?? '';
    assert.match(logo, /^<picture class="logo-mark"><source srcset="\/assets\/brand\/logo-mark-dark\.svg" media="\(prefers-color-scheme: dark\)"><img src="\/assets\/brand\/logo-mark-light\.svg" alt=""/, page);
    assert.ok(logo.endsWith(`<span lang="en" dir="ltr">${company.brandName}</span>`), page);
  }
});

test('Arabic: the mark follows the page direction (only the Latin name is left to right)', () => {
  const html = String(read('ar/index.html'));
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.doesNotMatch(/<a class="logo"[^>]*>/.exec(html)[0], /dir=/);
});

test('the icons: sizes as the manifest and the head say', () => {
  const size = (f) => [read(f).readUInt32BE(16), read(f).readUInt32BE(20)];
  assert.deepEqual(size('apple-touch-icon.png'), [180, 180]);
  assert.deepEqual(size('assets/brand/icon-192.png'), [192, 192]);
  assert.deepEqual(size('assets/brand/icon-512.png'), [512, 512]);
  assert.deepEqual(size('assets/brand/og-image.png'), [1200, 630]);
  const ico = read('favicon.ico');
  assert.deepEqual([0, 1, 2].map((i) => ico[6 + 16 * i]), [16, 32, 48]);
  const manifest = JSON.parse(read('site.webmanifest'));
  assert.equal(manifest.name, company.brandName);
  for (const icon of manifest.icons) assert.ok(fs.existsSync(new URL(icon.src.slice(1), root)), icon.src);
});
