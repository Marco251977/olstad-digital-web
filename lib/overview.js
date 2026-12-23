// /admin (Marco 04.12): ONE statistics page with a card per app. The numbers for every app – store numbers, RevenueCat,
// signed-in users and the status per source – come from ONE place, Saldo's Edge Function stats-summary (format in the Saldo
// repo docs/store-stats.md), fetched here on the server with SALDO_STATS_KEY (never in the browser):
//   GET <SALDO_STATS_URL>/apps                    → { apps: [{ id, name, firstDay, sources, revenuecat, subscriptions, users }] }
//   GET <SALDO_STATS_URL>/<app>?range=30d|all      → { app, range, period, stores, revenue (+ month), users, sources }
// New apps come from that list by themselves. An app id is the stats id (saldo_pocket); data/apps.json links it to the
// website's app (home.stats.summaryId), which gives the icon and the app's own admin page when the website knows it.
// Before Saldo publishes /apps (or when it answers something else) the list falls back to the apps in data/apps.json that
// have statistics, so the page still shows them. PlanTravel's usage numbers (PlanTravel's own server) are not here: the
// page fetches them with the action «stats» as before (lib/stats.js, source «plantravel»).
//
// Like lib/stats.js the answer is never passed on as it is: only known blocks, numbers, null, booleans, dates and short codes
// (clean()), an app's brand name as the only text. A missing number stays null (the page shows «–»), never 0.

import appList from '../data/apps.json' with { type: 'json' };
import { USERS_NOT_APPLICABLE } from '../assets/admin-stats.js';
import { addConverted, clean, count, fetchSource, SALDO_CONVERT } from './stats.js';

export const RANGES = ['30d', 'all'];
export const APP_ID = /^[a-z0-9_]{1,40}$/;
const NAME = /^[\p{L}\p{N} ./+&'’-]{1,40}$/u;
const CODE = /^[A-Za-z0-9_:,]{1,64}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-\d{2}$/;
const MAX_APPS = 50;

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const code = (v) => (typeof v === 'string' && CODE.test(v) ? v : null);
const bool = (v) => (typeof v === 'boolean' ? v : null);

/** The apps in data/apps.json with statistics, as a list in the same form (the fallback before Saldo's /apps exists). */
export function knownApps() {
  return appList.apps
    .filter((a) => a.home?.stats?.summaryId)
    .sort((a, b) => a.home.order - b.home.order)
    .map((a) => ({ id: a.home.stats.summaryId, name: a.name, firstDay: null, sources: [], revenuecat: null, subscriptions: null, users: null }));
}

/** Saldo's app list, cleaned: id and brand name required, the rest known codes, booleans and a date. */
export function cleanApps(raw) {
  if (!isObject(raw) || !Array.isArray(raw.apps)) return null;
  const out = [];
  for (const a of raw.apps.slice(0, MAX_APPS)) {
    if (!isObject(a) || typeof a.id !== 'string' || !APP_ID.test(a.id) || out.some((x) => x.id === a.id)) continue;
    out.push({
      id: a.id,
      name: typeof a.name === 'string' && NAME.test(a.name) ? a.name : a.id,
      firstDay: typeof a.firstDay === 'string' && DAY.test(a.firstDay) ? a.firstDay : null,
      sources: Array.isArray(a.sources) ? a.sources.map(code).filter(Boolean).slice(0, 10) : [],
      revenuecat: bool(a.revenuecat),
      subscriptions: bool(a.subscriptions),
      users: a.users === 'counted' || a.users === USERS_NOT_APPLICABLE ? a.users : null,
    });
  }
  return out;
}

/**
 * users: «not_applicable» (no sign-in), { total, newInPeriod }, { error: code } (not set up / failed), or null. The new
 * ones are «newInPeriod» in Saldo's docs and answer (04.12); «new» is read too (the name in Marco's prompt).
 */
export function cleanUsers(u) {
  if (u === USERS_NOT_APPLICABLE) return u;
  if (!isObject(u)) return null;
  if ('error' in u) return { error: code(u.error) ?? 'error' };
  return { total: count(u.total), newInPeriod: count(u.newInPeriod ?? u.new) };
}

/** One app's summary, cleaned (the same rules as lib/stats.js) plus this month's revenue, users and the sources. */
export function cleanOverview(raw) {
  const r = isObject(raw) ? raw : {};
  const block = (name) => {
    const c = clean(r[name], name, 0);
    return isObject(c) ? c : null;
  };
  const revenue = block('revenue');
  if (revenue) {
    const m = isObject(r.revenue?.month) ? r.revenue.month : null;
    revenue.month = m && typeof m.month === 'string' && MONTH.test(m.month) ? { month: m.month, revenue: count(m.revenue) } : null;
  }
  return {
    app: typeof r.app === 'string' && APP_ID.test(r.app) ? r.app : null,
    range: RANGES.includes(r.range) ? r.range : null,
    period: block('period'),
    stores: block('stores'),
    revenue,
    users: cleanUsers(r.users),
    sources: block('sources'),
  };
}

function settings(env) {
  const base = String(env.SALDO_STATS_URL ?? '').trim().replace(/\/$/, '');
  const key = String(env.SALDO_STATS_KEY ?? '').trim();
  const missing = [!base && 'SALDO_STATS_URL', !key && 'SALDO_STATS_KEY'].filter(Boolean);
  if (missing.length) console.error(`admin overview: not configured, missing ${missing.join(', ')}`);
  return { base, key, missing };
}

/** The apps for the cards: 200 { apps, fallback }. fallback true = Saldo's list was not there (data/apps.json instead). */
export async function fetchOverviewApps(env = process.env, fetcher = fetch) {
  const { base, key, missing } = settings(env);
  if (missing.length) return { status: 503, body: { error: 'stats_not_configured', missing } };
  const got = await fetchSource('overview apps', `${base}/apps`, key, fetcher);
  if (got.status !== 200) return got;
  const apps = cleanApps(got.body.raw);
  return { status: 200, body: apps ? { apps, fallback: false } : { apps: knownApps(), fallback: true } };
}

/**
 * Whether an app has subscription products, from Saldo's app list (the one source, also for the cards on /admin): true,
 * false, or null when the list is not there or does not say (the page then shows the subscription numbers as before).
 */
export async function subscriptionsOf(app, env = process.env, fetcher = fetch) {
  if (typeof app !== 'string' || !APP_ID.test(app)) return null;
  const got = await fetchOverviewApps(env, fetcher);
  if (got.status !== 200 || got.body.fallback) return null;
  return got.body.apps.find((a) => a.id === app)?.subscriptions ?? null;
}

/** One app's numbers for the period (30d = the last 30 days, all = since launch): 200 { data }, else an error code. */
export async function fetchOverview(app, range, env = process.env, fetcher = fetch) {
  if (typeof app !== 'string' || !APP_ID.test(app) || !RANGES.includes(range)) return { status: 400, body: { error: 'bad_request' } };
  const { base, key, missing } = settings(env);
  if (missing.length) return { status: 503, body: { error: 'stats_not_configured', missing } };
  const got = await fetchSource(`overview ${app}`, `${base}/${app}?range=${range}`, key, fetcher);
  if (got.status !== 200) return got;
  const data = cleanOverview(got.body.raw);
  // stats-summary answers Saldo Pocket for an app it does not know: never show those numbers as another app's.
  if (data.app && data.app !== app) return { status: 502, body: { error: 'source', code: 'wrong_app' } };
  await addConverted(data, SALDO_CONVERT, base, env, fetcher);
  return { status: 200, body: { data } };
}
