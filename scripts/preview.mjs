// A local preview of the static pages, the way Vercel serves them (cleanUrls: /nb/saldo-pocket/privacy → .html).
// Nothing is published; the language middleware does not run here (an address without a language shows the English
// fallback page). The «headers» in vercel.json are sent too (sources with a literal path or a trailing «(.*)»), so
// /config/*.json can be checked with curl -I. Stop with Ctrl-C.
//   npm run preview              http://localhost:4173
//   PORT=5000 npm run preview
//
// /admin locally (Marco 04.12): POST /api/admin runs the real api/admin.js here, already signed in as a local preview
// address (a session made with a random secret that lives only in this process – the real sign-in is not used or changed).
//   npm run preview                         example numbers (test/fixtures/overview-sample.mjs): no key, every state
//   PREVIEW_ADMIN=real npm run preview      the real numbers: SALDO_STATS_URL, SALDO_STATS_KEY, SUPABASE_ANON_KEY,
//                                           PLANTRAVEL_API_URL and PLANTRAVEL_STATS_KEY from the environment of this
//                                           process only (from the keys folder; never written to a file)
// Only 127.0.0.1 is listened on. Statistics only: «Til godkjenning» and «Abonnementsvarsel» answer «not set up» here.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT ?? 4173);
const vercelHeaders = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')).headers ?? [];
const headersFor = (url) =>
  Object.fromEntries(
    vercelHeaders
      .filter(({ source }) => (source.endsWith('(.*)') ? url.startsWith(source.slice(0, -4)) : url === source))
      .flatMap(({ headers }) => headers.map(({ key, value }) => [key, value])),
  );
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };

const PREVIEW_EMAIL = 'forhandsvisning@localhost';
const real = process.env.PREVIEW_ADMIN === 'real';
const demoBase = 'https://saldo.preview.invalid/functions/v1/stats-summary';
const adminEnv = {
  ADMIN_EMAILS: PREVIEW_EMAIL,
  ADMIN_PASSWORD_HASH: 'preview-only',
  ADMIN_SESSION_SECRET: crypto.randomBytes(32).toString('hex'),
  ...(real
    ? Object.fromEntries(['SALDO_STATS_URL', 'SALDO_STATS_KEY', 'SUPABASE_ANON_KEY', 'PLANTRAVEL_API_URL', 'PLANTRAVEL_STATS_KEY'].map((k) => [k, process.env[k] ?? '']))
    : { SALDO_STATS_URL: demoBase, SALDO_STATS_KEY: 'example', SUPABASE_ANON_KEY: 'example', PLANTRAVEL_API_URL: 'https://plantravel.preview.invalid', PLANTRAVEL_STATS_KEY: 'example' }),
};

/** Example answers for the sources (only in example mode): Saldo's stats-summary, its exchange rates, PlanTravel. */
async function exampleFetch(url) {
  const sample = await import('../test/fixtures/overview-sample.mjs');
  const u = new URL(url);
  const ok = (body) => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  if (u.hostname === 'plantravel.preview.invalid') return ok(sample.samplePlanTravelUsage());
  if (u.pathname.endsWith('/exchange-rates')) return ok({ base: 'EUR', rates: { NOK: 11.72, EUR: 1 }, date: '2026-12-04' });
  const rest = u.pathname.split('/stats-summary')[1]?.replace(/^\//, '') ?? '';
  if (rest === 'apps') return ok(sample.SAMPLE_APPS);
  return ok(sample.sampleSummary(rest || 'saldo_pocket', u.searchParams.get('range') === 'all' ? 'all' : '30d'));
}

async function adminApi(req, res) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const { handle } = await import('../api/admin.js');
  const { SESSION_COOKIE, sessionValue } = await import('../lib/admin-auth.js');
  const request = new Request('https://localhost/api/admin', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: `${SESSION_COOKIE}=${sessionValue(PREVIEW_EMAIL, adminEnv)}` },
    body: Buffer.concat(chunks),
  });
  const answer = await handle(request, adminEnv, real ? fetch : exampleFetch);
  res.writeHead(answer.status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(await answer.text());
}

http
  .createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/api/admin') {
      adminApi(req, res).catch(() => res.writeHead(502, { 'Content-Type': 'application/json' }).end('{"error":"server"}'));
      return;
    }
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const base = path.join(root, path.normalize(url).replace(/^(\.\.[/\\])+/, ''));
    const file = [base, `${base}.html`, path.join(base, 'index.html')].find((f) => f.startsWith(root) && fs.existsSync(f) && fs.statSync(f).isFile());
    if (!file || file.includes(`${path.sep}node_modules${path.sep}`)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', ...headersFor(url) });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, '127.0.0.1', () => console.log(`Preview: http://localhost:${port}/nb/privacy · http://localhost:${port}/admin (${real ? 'real numbers' : 'example numbers'}) (Ctrl-C to stop)`));
