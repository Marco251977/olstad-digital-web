// Example answers in the format of Saldo's stats-summary (/apps and /<app>?range=…, docs/store-stats.md in the Saldo repo)
// and PlanTravel's /stats/summary – made-up numbers only, no person. Used by test/admin-overview.test.mjs and by the local
// preview with example numbers (npm run preview:admin), so /admin can be seen in every state without any key:
// Saldo Pocket (everything), PlanTravel (usage numbers from its own server too), Road to Nordkapp (no sign-in, Apple
// analytics not ordered) and «Ny app» (in the list, no numbers yet – every value «–»).

const TODAY = '2026-12-04';
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
/** A repeatable «random» 0–1 per seed. */
const noise = (seed) => {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
};
const METRICS = ['downloads', 'redownloads', 'uninstalls', 'active_devices', 'page_views', 'store_acquisitions', 'crashes', 'anrs'];
const empty = () => Object.fromEntries(METRICS.map((m) => [m, null]));

export const SAMPLE_APPS = {
  apps: [
    { id: 'saldo_pocket', name: 'Saldo Pocket', firstDay: '2025-12-03', sources: ['apple_sales', 'apple_analytics', 'google_play', 'revenuecat'], revenuecat: true, subscriptions: true, users: 'counted' },
    { id: 'plantravel', name: 'PlanTravel', firstDay: '2025-06-10', sources: ['apple_sales', 'apple_analytics', 'google_play', 'revenuecat'], revenuecat: true, subscriptions: true, users: 'counted' },
    { id: 'road_to_nordkapp', name: 'Road to Nordkapp', firstDay: '2026-11-20', sources: ['apple_sales', 'apple_analytics', 'google_play', 'revenuecat'], revenuecat: true, subscriptions: false, users: 'not_applicable' },
    { id: 'ny_app', name: 'Ny app', firstDay: null, sources: ['apple_sales', 'google_play'], revenuecat: false, subscriptions: false, users: 'counted' },
  ],
};

const SCALE = { saldo_pocket: 14, plantravel: 30, road_to_nordkapp: 6, ny_app: 0 };

/** One app's summary for a period, the way stats-summary sends it. */
export function sampleSummary(app, range = '30d', today = TODAY) {
  const meta = SAMPLE_APPS.apps.find((a) => a.id === app);
  const scale = SCALE[app] ?? 0;
  const first = meta?.firstDay && range === 'all' ? meta.firstDay : addDays(today, -29);
  const from = first > addDays(today, -29) && range !== 'all' ? first : first;
  const days = [];
  for (let d = from; d <= today; d = addDays(d, 1)) days.push(d);
  const seed = app.length * 31;
  const ios = {};
  const android = {};
  const revDays = {};
  let devices = 400 * (scale / 10);
  days.forEach((day, i) => {
    const s = seed + i;
    // Apple comes a day late, Google three days late: no row for those days (null, never 0).
    const appleIn = day < today;
    const googleIn = day <= addDays(today, -3);
    const live = meta?.firstDay ? day >= meta.firstDay : false;
    ios[day] = empty();
    android[day] = empty();
    if (live && scale && appleIn) {
      ios[day].downloads = Math.round(scale * (0.6 + noise(s)));
      ios[day].redownloads = Math.round(scale * 0.2 * noise(s + 1));
      ios[day].page_views = Math.round(scale * (4 + 3 * noise(s + 2)));
      ios[day].crashes = noise(s + 3) > 0.85 ? 1 : 0;
      // Apple analytics not ordered for Road to Nordkapp: no uninstalls or page views from Apple there.
      if (app === 'road_to_nordkapp') ios[day].page_views = null;
      else ios[day].uninstalls = Math.round(scale * 0.1 * noise(s + 4));
    }
    if (live && scale && googleIn) {
      android[day].downloads = Math.round(scale * 0.7 * (0.5 + noise(s + 5)));
      android[day].uninstalls = Math.round(scale * 0.15 * noise(s + 6));
      devices += android[day].downloads - android[day].uninstalls;
      android[day].active_devices = Math.round(devices);
      android[day].page_views = Math.round(scale * (3 + 2 * noise(s + 7)));
      android[day].store_acquisitions = Math.round(scale * 0.5 * noise(s + 8));
      android[day].crashes = noise(s + 9) > 0.9 ? 1 : 0;
      android[day].anrs = 0;
    }
    if (live && meta?.revenuecat && scale) revDays[day] = { revenue: noise(s + 10) > 0.5 ? Math.round(scale * 9.9 * noise(s + 11) * 100) / 100 : 0, new_customers: Math.round(scale * 0.3 * noise(s + 12)), cancellations: noise(s + 13) > 0.8 ? 1 : 0 };
    else revDays[day] = { revenue: null, new_customers: null, cancellations: null };
  });
  const countries = (k) => (scale ? { NO: { downloads: Math.round(scale * 18 * k), uninstalls: Math.round(scale * k), page_views: null }, SE: { downloads: Math.round(scale * 4 * k), uninstalls: null, page_views: null }, DK: { downloads: Math.round(scale * 3 * k), uninstalls: null, page_views: null }, DE: { downloads: Math.round(scale * 2 * k), uninstalls: null, page_views: null }, US: { downloads: Math.round(scale * k), uninstalls: null, page_views: null }, ZZ: { downloads: Math.round(scale * 1.5 * k), uninstalls: null, page_views: null } } : {});
  const factor = days.length / 30;
  const monthRev = Object.entries(revDays).filter(([d, v]) => d >= `${today.slice(0, 7)}-01` && typeof v.revenue === 'number').reduce((a, [, v]) => a + v.revenue, 0);
  const fetched = `${today}T16:41:12.000Z`;
  const reasonIos = app === 'road_to_nordkapp' ? 'apple_analytics:no_ongoing_request' : null;
  return {
    app,
    range,
    period: { from, to: today, days: days.length },
    stores: {
      note: 'store_counts_include_own_devices',
      ios: { fetchedAt: scale ? fetched : null, reason: reasonIos, days: ios, countries: countries(factor) },
      android: { fetchedAt: scale || app === 'ny_app' ? fetched : null, reason: app === 'ny_app' ? 'google_play:no_files' : null, days: android, countries: countries(factor * 0.6) },
    },
    revenue: meta?.revenuecat
      ? {
          note: 'includes_own_purchases',
          currency: 'NOK',
          fetchedAt: fetched,
          reason: null,
          asOf: today,
          current: { all: { all: { active_subscriptions: meta.subscriptions ? scale * 3 : null, active_trials: meta.subscriptions ? scale : null, mrr: meta.subscriptions ? scale * 31.5 : null } } },
          days: revDays,
          month: { month: today.slice(0, 7), revenue: Math.round(monthRev * 100) / 100 },
        }
      : { note: 'includes_own_purchases', currency: null, fetchedAt: null, reason: 'revenuecat:not_configured', asOf: null, current: {}, days: {}, month: { month: today.slice(0, 7), revenue: null } },
    usage: null,
    users: meta?.users === 'not_applicable' ? 'not_applicable' : app === 'ny_app' ? { error: 'not_configured' } : { total: scale * 90, newInPeriod: Math.round(scale * 6 * factor) },
    sources: Object.fromEntries(
      (meta?.sources ?? []).map((src) => {
        if (app === 'ny_app') return [src, { ok: src === 'google_play' ? true : null, reason: src === 'google_play' ? 'no_files' : 'never_fetched', fetchedAt: src === 'google_play' ? fetched : null, lastDay: null }];
        if (src === 'apple_analytics' && app === 'road_to_nordkapp') return [src, { ok: false, reason: 'no_ongoing_request', fetchedAt: fetched, lastDay: null }];
        const lastDay = src === 'google_play' ? addDays(today, -3) : src === 'revenuecat' ? today : addDays(today, -1);
        return [src, { ok: true, reason: null, fetchedAt: fetched, lastDay }];
      }),
    ),
  };
}

/** PlanTravel's own usage numbers (PlanTravel's /stats/summary, shortened), for the section under the PlanTravel card. */
export function samplePlanTravelUsage(today = TODAY) {
  const byDay = {};
  for (let i = 29; i >= 0; i -= 1) byDay[addDays(today, -i)] = Math.round(20 + 15 * noise(i));
  return {
    period: { from: addDays(today, -29), to: today, days: 30 },
    active: { day: 41, week: 180, month: 520 },
    activeWeb: { day: 12, week: 60, month: 210 },
    retention: { day1: 0.41, day7: 0.22, month1: null },
    onboarding: { started: 140, done: 112, skipped: 20 },
    events: { app_active: 3100, 'search_done:flight': 820, plan_created: 240 },
    platforms: { ios: 300, android: 190, web: 30 },
    versions: { '1.4.0': 410, '1.3.2': 110 },
    languages: { nb: 300, en: 160, de: 60 },
    providerClicks: { from: addDays(today, -29), total: 96, byProvider: {}, byType: {}, names: {} },
    db: { newAccounts: { firstDate: addDays(today, -29), total: 80, byDay }, newPlans: { firstDate: addDays(today, -29), total: 240, byDay }, activePlans: 610 },
    includesTest: false,
  };
}
