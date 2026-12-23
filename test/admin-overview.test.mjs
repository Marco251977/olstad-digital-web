// /admin (Marco 04.12): the overview with a card per app. The numbers come from Saldo's stats-summary (/apps and /<app>?range=)
// on the server only; only aggregate numbers reach the page; a missing number is «–», never 0; only signed-in addresses on
// the allowlist get them; the texts are keys in i18n/admin/nb.json; the app pages /admin/<app> are not changed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

import { handle } from '../api/admin.js';
import { SESSION_COOKIE, sessionValue } from '../lib/admin-auth.js';
import { cleanApps, cleanOverview, fetchOverview, fetchOverviewApps, knownApps } from '../lib/overview.js';
import { analyticsRows, cardModel, countryRows, downloadsWindow, hasSubscriptions, inNok, niceMax, plural, reasonText, sourceRows, sourceStateText, storesUntil, sumOf } from '../assets/admin-overview.js';
import { SAMPLE_APPS, sampleSummary } from './fixtures/overview-sample.mjs';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const X = JSON.parse(read('i18n/admin/nb.json'));
const BASE = 'https://saldo.example/functions/v1/stats-summary';
const ENV = { ADMIN_EMAILS: 'owner@example.com', ADMIN_PASSWORD_HASH: '$2b$04$test.hash.only.for.signing.cookies..', ADMIN_SESSION_SECRET: 'test-session-secret', SALDO_STATS_URL: `${BASE}/`, SALDO_STATS_KEY: 'saldo-secret', SUPABASE_ANON_KEY: 'anon' };
const ok = (body) => new Response(JSON.stringify(body), { status: 200 });

function fakeFetch(answer) {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    if (String(url).endsWith('/exchange-rates')) return ok({ base: 'EUR', rates: { NOK: 11.7 }, date: '2026-12-04' });
    return answer(new URL(url));
  };
  return { fetcher, calls };
}
const post = (body, who = 'owner@example.com') =>
  new Request('https://x/api/admin', { method: 'POST', headers: { 'content-type': 'application/json', ...(who ? { cookie: `${SESSION_COOKIE}=${sessionValue(who, ENV)}` } : {}) }, body: JSON.stringify(body) });

test('the app list: only ids, brand names, codes, booleans and a date get through', () => {
  const apps = cleanApps({ apps: [...SAMPLE_APPS.apps, { id: 'Bad Id!', name: 'x' }, { id: 'evil', name: 'mail@example.com', secret: 'k', users: 'everyone' }, { id: 'saldo_pocket', name: 'dup' }] });
  assert.deepEqual(apps.map((a) => a.id), ['saldo_pocket', 'plantravel', 'road_to_nordkapp', 'ny_app', 'evil']);
  const evil = apps.find((a) => a.id === 'evil');
  assert.equal(evil.name, 'evil'); // an e-mail is never a name
  assert.equal(evil.users, null);
  assert.ok(!('secret' in evil));
  assert.equal(cleanApps({ period: {} }), null); // the old answer (no list) → null → fallback
});

test('the summary: unknown fields and text are dropped, a missing number stays null, users in every form', () => {
  const raw = sampleSummary('saldo_pocket');
  raw.stores.ios.email = 'a@b.no';
  raw.stores.ios.days['2026-12-01'].note = 'free text';
  raw.extra = { anything: 1 };
  const d = cleanOverview(raw);
  assert.ok(!('extra' in d));
  assert.ok(!('email' in d.stores.ios));
  assert.equal(d.stores.ios.days['2026-12-01'].note, null); // a sentence is never kept
  assert.equal(d.stores.ios.days['2026-12-04'].downloads, null); // Apple a day late: null, not 0
  assert.deepEqual(d.revenue.month.month, '2026-12');
  assert.equal(d.sources.google_play.lastDay, '2026-12-01');
  assert.equal(cleanOverview({ users: 'not_applicable' }).users, 'not_applicable');
  assert.deepEqual(cleanOverview({ users: { total: 5, newInPeriod: 'x', email: 'a@b.no' } }).users, { total: 5, newInPeriod: null });
  assert.deepEqual(cleanOverview({ users: { error: 'not_configured' } }).users, { error: 'not_configured' });
  assert.deepEqual(cleanOverview({ users: { total: 46, new: 3 } }).users, { total: 46, newInPeriod: 3 }); // «new» read too
  assert.deepEqual(cleanOverview({ users: { error: 'some sentence here' } }).users, { error: 'error' });
  assert.equal(cleanOverview({ users: 0 }).users, null);
  assert.equal(cleanOverview({ revenue: { month: { month: 'desember', revenue: 3 } } }).revenue.month, null);
});

test('fetching: the key only in the header, the app and period in the URL, NOK rate added, wrong app refused', async () => {
  const { fetcher, calls } = fakeFetch((u) => ok(sampleSummary(u.pathname.split('/').pop(), u.searchParams.get('range'))));
  const r = await fetchOverview('road_to_nordkapp', 'all', ENV, fetcher);
  assert.equal(r.status, 200);
  assert.equal(calls[0].url, `${BASE}/road_to_nordkapp?range=all`);
  assert.equal(calls[0].init.headers.authorization, 'Bearer saldo-secret');
  assert.ok(!calls[0].url.includes('saldo-secret'));
  assert.equal(r.body.data.range, 'all');
  assert.equal(r.body.data.revenue.converted.currency, 'NOK');
  assert.ok(!JSON.stringify(r.body).includes('saldo-secret'));
  // stats-summary answers Saldo Pocket for an app it does not know: never shown as the other app.
  const wrong = await fetchOverview('ny_app', '30d', ENV, fakeFetch(() => ok(sampleSummary('saldo_pocket'))).fetcher);
  assert.deepEqual(wrong, { status: 502, body: { error: 'source', code: 'wrong_app' } });
  assert.equal((await fetchOverview('../x', '30d', ENV, fetcher)).status, 400);
  assert.equal((await fetchOverview('saldo_pocket', '7d', ENV, fetcher)).status, 400);
  assert.deepEqual((await fetchOverview('saldo_pocket', '30d', { ...ENV, SALDO_STATS_KEY: '' }, fetcher)).body, { error: 'stats_not_configured', missing: ['SALDO_STATS_KEY'] });
  const refused = await fetchOverview('saldo_pocket', '30d', ENV, async () => new Response('{}', { status: 401 }));
  assert.equal(refused.body.error, 'source_refused');
});

test('the app list falls back to the website apps with statistics before Saldo publishes /apps', async () => {
  const before = await fetchOverviewApps(ENV, fakeFetch(() => ok(sampleSummary('saldo_pocket'))).fetcher);
  assert.equal(before.body.fallback, true);
  assert.deepEqual(before.body.apps.map((a) => a.id), knownApps().map((a) => a.id));
  assert.ok(before.body.apps.some((a) => a.id === 'plantravel'));
  // data/apps.json links each website app to its stats id.
  assert.deepEqual(before.body.apps.map((a) => a.id).sort(), ['plantravel', 'road_to_nordkapp', 'saldo_pocket']);
  const after = await fetchOverviewApps(ENV, fakeFetch(() => ok(SAMPLE_APPS)).fetcher);
  assert.equal(after.body.fallback, false);
  assert.equal(after.body.apps.length, 4);
});

test('/api/admin: the overview only with a session on the allowlist', async () => {
  const { fetcher } = fakeFetch((u) => (u.pathname.endsWith('/apps') ? ok(SAMPLE_APPS) : ok(sampleSummary('plantravel'))));
  assert.equal((await handle(post({ action: 'overviewApps' }, null), ENV, fetcher)).status, 401);
  assert.equal((await handle(post({ action: 'overview', app: 'plantravel', range: '30d' }, 'other@example.com'), ENV, fetcher)).status, 403);
  const r = await handle(post({ action: 'overview', app: 'plantravel', range: '30d' }), ENV, fetcher);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).data.app, 'plantravel');
  const list = await handle(post({ action: 'overviewApps' }), ENV, fetcher);
  assert.equal((await list.json()).apps[2].users, 'not_applicable');
});

test('the card: 7 days against the 7 before, ending on the newest day with numbers; missing is null, never 0', () => {
  const day = (d, ios, android) => [d, { downloads: ios }, { downloads: android }];
  const rows = [];
  for (let i = 1; i <= 14; i += 1) rows.push(day(`2026-11-${String(i + 10).padStart(2, '0')}`, i <= 7 ? 1 : 2, null));
  rows.push(day('2026-11-25', null, null)); // today, nothing in yet
  const d = { period: { from: '2026-11-11', to: '2026-11-25', days: 15 }, stores: { ios: { days: Object.fromEntries(rows.map((r) => [r[0], r[1]])) }, android: { days: Object.fromEntries(rows.map((r) => [r[0], r[2]])) } } };
  assert.deepEqual(downloadsWindow(d), { current: 14, previous: 7, until: '2026-11-24', change: 7 });
  assert.deepEqual(downloadsWindow({ period: { from: '2026-11-01', to: '2026-11-03', days: 3 }, stores: {} }), { current: null, previous: null, until: null, change: null });
  const only = downloadsWindow({ period: { from: '2026-11-20', to: '2026-11-21', days: 2 }, stores: { ios: { days: { '2026-11-21': { downloads: 0 } } } } });
  assert.equal(only.current, 0); // a real 0 is 0
  assert.equal(only.previous, null);
  const empty = cardModel(cleanOverview(sampleSummary('ny_app')));
  assert.equal(empty.downloads.current, null);
  assert.equal(empty.activeDevices.value, null);
  assert.equal(empty.revenueMonth.amount, null);
  const saldo = cardModel(cleanOverview(sampleSummary('saldo_pocket')));
  assert.equal(saldo.activeDevices.date, '2026-12-01');
  assert.equal(saldo.revenueMonth.amount.approx, false);
});

test('the last day per store: each store on its own day (Apple a day late, Google three), null without numbers', () => {
  assert.deepEqual(storesUntil(cleanOverview(sampleSummary('saldo_pocket'))), { ios: '2026-12-03', android: '2026-12-01' });
  assert.deepEqual(storesUntil(cleanOverview(sampleSummary('ny_app'))), { ios: null, android: null });
});

test('trials, subscriptions and MRR only for an app with subscription products; unknown = shown', () => {
  const byId = Object.fromEntries(SAMPLE_APPS.apps.map((a) => [a.id, a]));
  assert.equal(hasSubscriptions(byId.saldo_pocket), true);
  assert.equal(hasSubscriptions(byId.road_to_nordkapp), false);
  assert.equal(hasSubscriptions({ id: 'x', subscriptions: null }), true);
});

test('NOK: as it is in NOK, else «ca.» with the rate, else null', () => {
  assert.deepEqual(inNok({ revenue: { currency: 'NOK' } }, 10), { value: 10, approx: false });
  assert.deepEqual(inNok({ revenue: { currency: 'EUR', converted: { currency: 'NOK', rate: 11.7 } } }, 10), { value: 117, approx: true });
  assert.equal(inNok({ revenue: { currency: 'EUR', converted: { currency: 'NOK', rate: null } } }, 10), null);
  assert.equal(inNok({ revenue: { currency: 'NOK' } }, null), null);
});

test('analytics, countries and sources', () => {
  const d = cleanOverview(sampleSummary('road_to_nordkapp'));
  const a = Object.fromEntries(analyticsRows(d).map((r) => [r.metric, r]));
  assert.equal(a.page_views.ios, null); // Apple analytics not ordered: «–»
  assert.ok(a.page_views.android > 0);
  assert.equal(a.redownloads.android, null);
  const c = countryRows(d);
  assert.equal(c[0].code, 'NO');
  assert.ok(c.length <= 10 && !c.some((r) => r.code === 'ALL'));
  const s = sourceRows(d);
  assert.equal(s.derived, false);
  assert.equal(s.rows.find((r) => r.id === 'apple_analytics').state, 'failed');
  assert.equal(reasonText('no_ongoing_request', X), 'Analysen er ikke bestilt hos Apple');
  assert.equal(reasonText('apple_analytics:forbidden,http_500', X), 'App Store (analyse): Ingen tilgang · HTTP 500');
  // Before Saldo sends «sources»: derived from the parts.
  const old = sourceRows({ stores: { ios: { fetchedAt: '2026-12-04T16:41:00Z', reason: null, days: { '2026-12-03': { downloads: 1 } } } }, revenue: { fetchedAt: null } });
  assert.equal(old.derived, true);
  assert.deepEqual(old.rows.map((r) => [r.id, r.state, r.lastDay]), [['ios', 'ok', '2026-12-03'], ['revenuecat', 'never', null]]);
});

test('small helpers', () => {
  assert.equal(sumOf([null, null]), null);
  assert.equal(sumOf([null, 0, 2]), 2);
  assert.deepEqual([0, 3, 30, 31, 480].map(niceMax), [1, 5, 50, 50, 500]);
  assert.equal(plural(X.range, 'text', 1, 'nb', { from: 'a', to: 'b' }), 'a – b (1 dag)');
  assert.equal(plural(X.range, 'text', 30, 'nb', { from: 'a', to: 'b' }), 'a – b (30 dager)');
});

test('every text key the overview uses exists in i18n/admin/nb.json', () => {
  const src = read('assets/admin-overview.js');
  const keys = [...src.matchAll(/\bx\.([a-zA-Z]+(?:\.[a-zA-Z]+)*)/g)].map((m) => m[1]);
  assert.ok(keys.length > 40);
  const get = (path) => path.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), X);
  for (const k of new Set(keys)) assert.notEqual(get(k), undefined, `missing x.${k}`);
  for (const k of ['up', 'down', 'same']) assert.ok(X.card[k]);
  for (const r of ['30d', 'all']) assert.ok(X.range[r]);
  for (const s of ['apple_sales', 'apple_analytics', 'google_play', 'revenuecat', 'ios', 'android']) assert.ok(X.sources.names[s]);
  // No text in the module itself: every Norwegian word comes from the file.
  assert.ok(!/['"`](Nedlast|Inntekt|Aktive|Ikke|Feil)/.test(src));
});

test('/admin: the overview page with noindex and the series tokens; /admin/<app> pages without it', () => {
  const hub = read('admin.html');
  assert.match(hub, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(hub, /id="overview" class="admin-overview" lang="nb"/);
  assert.match(hub, /var OVERVIEW = /);
  assert.ok(!/SALDO_STATS_KEY|saldo-secret/.test(hub));
  for (const app of ['plantravel', 'saldo-pocket', 'road-to-nordkapp']) {
    const page = read(`admin/${app}.html`);
    assert.ok(!page.includes('OVERVIEW') && !page.includes('admin-overview'), app);
    assert.match(page, /id="stats"/);
  }
  const tokens = read('assets/home-tokens.css');
  assert.equal(tokens.match(/--series-1:/g).length, 2); // light and dark
  assert.equal(tokens.match(/--series-2:/g).length, 2);
  assert.ok(!/#[0-9a-f]{3,6}\b/i.test(read('assets/admin-overview.js'))); // colours only from tokens
});

test('status per source: OK only with a day of numbers, «Ingen tall ennå» without one, errors as before', () => {
  const at = '2026-12-04T14:18:52Z';
  const d = { sources: {
    apple_sales: { ok: true, reason: null, fetchedAt: at, lastDay: '2026-12-02' },
    apple_analytics: { ok: true, reason: null, fetchedAt: at, lastDay: null },
    google_play: { ok: true, reason: 'no_files', fetchedAt: at, lastDay: null },
    revenuecat: { ok: false, reason: 'forbidden', fetchedAt: at, lastDay: '2026-12-01' },
  } };
  const rows = Object.fromEntries(sourceRows(d).rows.map((r) => [r.id, r]));
  assert.equal(rows.apple_sales.state, 'ok');
  assert.equal(sourceStateText(rows.apple_sales, X), 'OK');
  assert.equal(rows.apple_analytics.state, 'empty');
  assert.equal(sourceStateText(rows.apple_analytics, X), 'Ingen tall ennå');
  assert.equal(sourceStateText(rows.google_play, X), 'Ingen tall ennå (Ingen filer ennå)');
  assert.equal(rows.revenuecat.state, 'failed'); // an error stays an error, also with older numbers
  assert.equal(sourceStateText(rows.revenuecat, X), 'Feil: Ingen tilgang');
  // Derived from the parts (an older stats-summary): the same rule.
  const old = sourceRows({ stores: { ios: { fetchedAt: at, reason: null, days: { '2026-12-03': { downloads: null } } } } });
  assert.equal(old.rows[0].state, 'empty');
  // The neutral colour is the muted token (checked for contrast in light and dark), never the error colour.
  assert.match(read('assets/home.css'), /\.ov-source-state\.ov-empty \{ color: var\(--muted\)/);
});

test('(23.12) App Store analytics: unique devices first, all views under; no unique number = null («–»), never 0', () => {
  const day = (o) => ({ page_views: null, page_views_unique: null, downloads: null, ...o });
  const d = cleanOverview({
    period: { from: '2026-12-01', to: '2026-12-03', days: 3 },
    stores: {
      ios: { days: { '2026-12-01': day({ page_views: 10, page_views_unique: 6 }), '2026-12-02': day({ page_views: 5 }), '2026-12-03': day({ page_views: 3, page_views_unique: 2 }) } },
      android: { days: { '2026-12-01': day({ page_views: 4 }) } },
    },
  });
  const rows = analyticsRows(d);
  assert.deepEqual(rows.slice(0, 2), [{ metric: 'page_views_unique', ios: 8, android: null }, { metric: 'page_views', ios: 18, android: 4 }]);
  assert.ok(X.analytics.metrics.page_views_unique && X.analytics.pageViewsUnique && X.analytics.pageViewsAll);
  assert.ok(!/blir høyere enn der/.test(JSON.stringify(X.analytics)), 'the old explanation is gone');
});
