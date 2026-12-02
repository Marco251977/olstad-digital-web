// Road to Nordkapp (Marco 02.12): the game reads a settings file from the website, /config/road-to-nordkapp.json, and a
// test copy, /config/road-to-nordkapp-test.json. Static files with a short cache, no redirect to a language address,
// no page around them (no tracking, cookies or analytics) and not indexed. The fields are documented in the game's repo;
// this side only checks the frame. How to change and publish: docs/config-filer.md.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const vercel = JSON.parse(read('vercel.json'));
const FILES = ['config/road-to-nordkapp.json', 'config/road-to-nordkapp-test.json'];

test('the settings files are valid JSON objects with a schema number', () => {
  for (const f of FILES) {
    const data = JSON.parse(read(f));
    assert.equal(typeof data, 'object', f);
    assert.ok(Number.isInteger(data.schema) && data.schema >= 1, `${f}: schema`);
  }
});

test('/config/* is served as JSON with a short cache and not indexed', () => {
  const rule = vercel.headers.find((h) => h.source === '/config/(.*)');
  assert.ok(rule, 'headers for /config/(.*) missing in vercel.json');
  const h = Object.fromEntries(rule.headers.map(({ key, value }) => [key.toLowerCase(), value]));
  assert.equal(h['content-type'], 'application/json');
  assert.match(h['cache-control'], /max-age=(\d+)/);
  assert.ok(Number(/max-age=(\d+)/.exec(h['cache-control'])[1]) <= 300, 'cache at most 5 minutes');
  assert.equal(h['x-robots-tag'], 'noindex');
});

test('no redirect or language middleware on /config', () => {
  assert.doesNotMatch(read('middleware.js'), /\/config/);
  for (const r of [...(vercel.redirects ?? []), ...(vercel.rewrites ?? [])]) assert.ok(!r.source.startsWith('/config'), r.source);
  assert.deepEqual(fs.readdirSync(new URL('../config/', import.meta.url)).filter((f) => !f.endsWith('.json')), [], 'only .json in config/');
});
