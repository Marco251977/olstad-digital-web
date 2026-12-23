// /admin (Marco 04.12): the statistics for every app on ONE page. At the top a row with one card per app (downloads the
// last 7 days with an arrow against the 7 before, active devices, revenue this month); the chosen card is marked, and
// choosing another changes the details under it at once, without loading the page again. The chosen app (and the period)
// are in the address (?app=plantravel&range=all), so a reload or a bookmark keeps them. New apps come from the app list in
// the data (lib/overview.js) by themselves; the row scrolls sideways when it does not fit.
//
// The details: downloads per day (iPhone and Android), active devices, App Store analytics, RevenueCat (NOK), signed-in
// users («Not relevant» when the app has no sign-in), top countries and the status per source with the day its numbers are
// for – the last 30 days or since launch. PlanTravel's usage numbers come from PlanTravel's own server as before
// (/assets/admin-stats.js, the action «stats») in their own section under the PlanTravel card.
//
// Norwegian only (Marco 04.12): the texts are keys in i18n/admin/nb.json, the language comes from that file (no fixed
// locale here); numbers, money and dates via Intl. A missing number is «–», never 0. Everything from the server is
// written with textContent / SVG attributes only, never read as HTML. Colours only from the tokens (--series-1/2 …).
// The model functions (cardModel, downloadsWindow, analyticsRows, countryRows, sourceRows, …) are plain data, tested in
// test/admin-overview.test.mjs.

import { formatters, MISSING, mountStats, USERS_NOT_APPLICABLE } from './admin-stats.js';

const SVG = 'http://www.w3.org/2000/svg';
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
export const RANGES = ['30d', 'all'];
export const ANALYTICS_METRICS = ['page_views_unique', 'page_views', 'downloads', 'redownloads', 'store_acquisitions', 'uninstalls', 'crashes', 'anrs'];
const PLATFORMS = ['ios', 'android'];
const TOP_COUNTRIES = 10;

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
// Placeholders: %name% in the page ({{name}} in i18n/admin, turned into %name% by the build like the other admin texts).
export const fill = (template, vars = {}) => String(template ?? '').replace(/%(\w+)%|\{\{(\w+)\}\}/g, (m, a, b) => ((a ?? b) in vars ? String(vars[a ?? b]) : m));
/** A plural text (key_one, key_other …) for count via Intl.PluralRules. */
export const plural = (texts, key, count, lang, vars = {}) => fill(texts[`${key}_${new Intl.PluralRules(lang).select(count)}`] ?? texts[`${key}_other`], { count, ...vars });
/** The sum of the numbers; null when there is none (never 0 for «no data»). */
export const sumOf = (values) => values.reduce((a, v) => (isNumber(v) ? (a ?? 0) + v : a), null);
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** Every day the summary has (the period, else the days the parts send), oldest first. */
export function daysOf(d) {
  const p = isObject(d?.period) ? d.period : null;
  if (p && ISO_DAY.test(p.from ?? '') && ISO_DAY.test(p.to ?? '') && p.from <= p.to) {
    const out = [];
    for (let day = p.from; day <= p.to && out.length < 4000; day = addDays(day, 1)) out.push(day);
    return out;
  }
  const keys = new Set();
  for (const pl of PLATFORMS) for (const k of Object.keys(d?.stores?.[pl]?.days ?? {})) if (ISO_DAY.test(k)) keys.add(k);
  for (const k of Object.keys(d?.revenue?.days ?? {})) if (ISO_DAY.test(k)) keys.add(k);
  return [...keys].sort();
}

const storeValue = (d, platform, day, metric) => {
  const v = d?.stores?.[platform]?.days?.[day]?.[metric];
  return isNumber(v) ? v : null;
};

/**
 * Downloads the last 7 days against the 7 before. The 7 days end on the newest day with a download number (Apple and
 * Google come a day or more late – today without numbers would look like a drop). null where a window has no number.
 */
export function downloadsWindow(d) {
  const days = daysOf(d);
  const perDay = Object.fromEntries(days.map((day) => [day, sumOf(PLATFORMS.map((p) => storeValue(d, p, day, 'downloads')))]));
  const until = [...days].reverse().find((day) => isNumber(perDay[day])) ?? null;
  if (!until) return { current: null, previous: null, until: null, change: null };
  const windowSum = (end) => sumOf(Array.from({ length: 7 }, (_, i) => perDay[addDays(end, -i)]));
  const current = windowSum(until);
  const previous = windowSum(addDays(until, -7));
  return { current, previous, until, change: isNumber(current) && isNumber(previous) ? current - previous : null };
}

/** The newest number of a store metric on a platform, with its day. */
export function latest(d, platform, metric) {
  const day = [...daysOf(d)].reverse().find((x) => isNumber(storeValue(d, platform, x, metric)));
  return day ? { value: storeValue(d, platform, day, metric), date: day } : { value: null, date: null };
}

/** An amount in NOK: as it is when the revenue is in NOK, else converted with the server's rate («ca.»); null without. */
export function inNok(d, v) {
  const r = d?.revenue;
  if (!isNumber(v) || !isObject(r)) return null;
  if (r.currency === 'NOK') return { value: v, approx: false };
  const rate = r.converted?.rate;
  return r.converted?.currency === 'NOK' && isNumber(rate) ? { value: Math.round(v * rate * 100) / 100, approx: true } : null;
}

/** Per store the newest day it has delivered a download number for (Apple and Google come late, each on its own day). */
export function storesUntil(d) {
  return Object.fromEntries(PLATFORMS.map((p) => [p, latest(d, p, 'downloads').date]));
}

/**
 * Trials, active subscriptions and MRR only mean something for an app with subscription products: hidden when the app
 * list says it has none (a one-time purchase only). Unknown (null, the fallback list) = shown.
 */
export const hasSubscriptions = (app) => app?.subscriptions !== false;

/** The card: downloads (7 against 7), active devices (Android, newest day), revenue this month in NOK. */
export function cardModel(d) {
  const month = isObject(d?.revenue?.month) ? d.revenue.month : null;
  return {
    downloads: downloadsWindow(d),
    activeDevices: latest(d, 'android', 'active_devices'),
    revenueMonth: { month: month?.month ?? null, amount: inNok(d, month?.revenue) },
  };
}

/** App Store analytics: per metric the sum for the period on each platform (null = no number). */
export function analyticsRows(d) {
  const days = daysOf(d);
  return ANALYTICS_METRICS.map((metric) => ({ metric, ios: sumOf(days.map((day) => storeValue(d, 'ios', day, metric))), android: sumOf(days.map((day) => storeValue(d, 'android', day, metric))) }));
}

/** The top countries by downloads (both platforms), largest first. ZZ = other countries; ALL is not a country. */
export function countryRows(d, top = TOP_COUNTRIES) {
  const codes = new Set();
  for (const p of PLATFORMS) for (const c of Object.keys(d?.stores?.[p]?.countries ?? {})) if (c !== 'ALL') codes.add(c);
  return [...codes]
    .map((code) => {
      const ios = d.stores.ios?.countries?.[code]?.downloads;
      const android = d.stores.android?.countries?.[code]?.downloads;
      const i = isNumber(ios) ? ios : null;
      const a = isNumber(android) ? android : null;
      return { code, ios: i, android: a, total: sumOf([i, a]) };
    })
    .filter((r) => isNumber(r.total) && r.total > 0)
    .sort((p, q) => q.total - p.total || p.code.localeCompare(q.code))
    .slice(0, top);
}

/** The newest day with any number in a { day: { metric: n } } map. */
const newestDay = (days) => Object.keys(isObject(days) ? days : {}).filter((k) => ISO_DAY.test(k) && Object.values(days[k] ?? {}).some(isNumber)).sort().pop() ?? null;

/**
 * The status per source: from the summary's «sources» (stats-summary from 04.12: ok, reason, fetchedAt, lastDay); before
 * that derived from the parts (App Store, Google Play, RevenueCat: when they were fetched, their reason, the newest day
 * with a number). state: ok | empty | failed | never. «empty» (Marco 04.12): fetched without an error but no day with
 * numbers yet (lastDay null) – never «OK» then.
 */
export function sourceRows(d) {
  if (isObject(d?.sources) && Object.keys(d.sources).length) {
    return {
      derived: false,
      rows: Object.entries(d.sources).map(([id, s]) => ({
        id,
        state: s?.ok === true ? (s?.lastDay ? 'ok' : 'empty') : s?.ok === false ? 'failed' : 'never',
        reason: typeof s?.reason === 'string' ? s.reason : null,
        lastDay: s?.lastDay ?? null,
        fetchedAt: s?.fetchedAt ?? null,
      })),
    };
  }
  const part = (id, p, lastDay) =>
    isObject(p) ? { id, state: p.fetchedAt ? (p.reason ? 'failed' : lastDay ? 'ok' : 'empty') : 'never', reason: p.reason ?? null, lastDay, fetchedAt: p.fetchedAt ?? null } : null;
  return {
    derived: true,
    rows: [
      ...PLATFORMS.map((p) => part(p, d?.stores?.[p], newestDay(d?.stores?.[p]?.days))),
      part('revenuecat', d?.revenue, d?.revenue?.asOf ?? newestDay(d?.revenue?.days)),
    ].filter(Boolean),
  };
}

/** The status text of a source row: OK, «Ingen tall ennå», «Feil: …» or «Ikke hentet ennå» (a reason in brackets). */
export function sourceStateText(s, x) {
  const why = reasonText(s.reason, x);
  if (s.state === 'ok' || s.state === 'empty') return why ? `${x.sources[s.state]} (${why})` : x.sources[s.state];
  if (s.state === 'failed') return `${x.sources.failed}: ${why ?? MISSING}`;
  return x.sources.never;
}

/** A reason code (or «source:code,source:code») as text. */
export function reasonText(code, x) {
  if (typeof code !== 'string' || !code) return null;
  const one = (c) => {
    if (/^http_\d+$/.test(c)) return `HTTP ${c.slice(5)}`;
    return x.sources.reasons[c] ?? c;
  };
  return code
    .split(',')
    .map((part) => {
      const [src, c] = part.includes(':') ? part.split(':') : [null, part];
      return src ? `${x.sources.names[src] ?? src}: ${one(c)}` : one(c);
    })
    .join(' · ');
}

// ---- Rendering ----

function maker(doc) {
  return (tag, cls, text) => {
    const e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
}

/** A round top for the y axis: 1, 2 or 5 × 10^n at or over max. */
export function niceMax(max) {
  if (!isNumber(max) || max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((m) => m * p).find((v) => v >= max);
}

/**
 * A line chart (one or two series) with a hover / keyboard crosshair and a table view. series = [{ label, values, color }]
 * (values per day, null = no number: the line has a gap there, never a drop to 0). Redrawn when its width changes.
 */
function lineChart(doc, { title, days, series, format, tick = format, f, x, caption = true }, observers) {
  const el = maker(doc);
  const box = el('figure', 'ov-chart');
  if (caption) box.appendChild(el('figcaption', 'ov-chart-title', title));
  const hasAny = series.some((s) => s.values.some(isNumber));
  if (!hasAny) {
    box.appendChild(el('p', 'stats-none', x.chart.empty));
    return box;
  }
  if (series.length > 1) {
    const legend = el('ul', 'ov-legend');
    for (const s of series) {
      const li = el('li');
      const sw = el('span', 'ov-swatch');
      sw.style.background = s.color;
      li.appendChild(sw);
      li.appendChild(el('span', null, s.label));
      legend.appendChild(li);
    }
    box.appendChild(legend);
  }
  const plot = el('div', 'ov-plot');
  const tip = el('div', 'ov-tip');
  tip.hidden = true;
  tip.setAttribute('aria-hidden', 'true');
  plot.appendChild(tip);
  box.appendChild(plot);
  const live = el('p', 'ov-sr');
  live.setAttribute('aria-live', 'polite');
  box.appendChild(live);
  const shortDate = new Intl.DateTimeFormat(f.lang, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const dayText = (day) => shortDate.format(new Date(`${day}T00:00:00Z`));
  const max = niceMax(Math.max(...series.flatMap((s) => s.values.filter(isNumber))));
  let width = 0;
  let index = null;
  let svg = null;
  const H = 200;
  // Room at the start for the longest y label (about 7 px per character at 12 px).
  // The y lines: 0, half and the top – no half line under 2 (it would be 0,5 or the same label twice).
  const levels = max >= 2 ? [0, max / 2, max] : [0, max];
  const pad = { top: 10, end: 12, bottom: 26, start: Math.max(32, Math.max(...levels.map((v) => tick(v).length)) * 7 + 14) };
  const xOf = (i) => (days.length === 1 ? pad.start + (width - pad.start - pad.end) / 2 : pad.start + (i * (width - pad.start - pad.end)) / (days.length - 1));
  const yOf = (v) => pad.top + (1 - v / max) * (H - pad.top - pad.bottom);
  const node = (tag, attrs, parent) => {
    const n = doc.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    if (parent) parent.appendChild(n);
    return n;
  };
  const show = (i) => {
    index = i;
    const guide = svg.querySelector('.ov-guide');
    const dots = svg.querySelector('.ov-dots');
    dots.textContent = '';
    if (i == null) {
      guide.setAttribute('visibility', 'hidden');
      tip.hidden = true;
      return;
    }
    guide.setAttribute('x1', xOf(i));
    guide.setAttribute('x2', xOf(i));
    guide.setAttribute('visibility', 'visible');
    tip.textContent = '';
    tip.appendChild(el('strong', null, f.date(days[i])));
    const parts = [f.date(days[i])];
    for (const s of series) {
      const v = s.values[i];
      if (isNumber(v)) node('circle', { cx: xOf(i), cy: yOf(v), r: 4.5, fill: s.color, stroke: 'var(--surface)', 'stroke-width': 2 }, dots);
      const line = el('span', 'ov-tip-row');
      const sw = el('span', 'ov-swatch');
      sw.style.background = s.color;
      line.appendChild(sw);
      line.appendChild(el('span', null, `${s.label}: ${format(v)}`));
      tip.appendChild(line);
      parts.push(`${s.label}: ${format(v)}`);
    }
    tip.hidden = false;
    const tw = tip.offsetWidth || 160;
    const left = Math.min(Math.max(xOf(i) + 12, 0), Math.max(width - tw, 0));
    tip.style.insetInlineStart = `${xOf(i) + 12 + tw > width ? Math.max(xOf(i) - 12 - tw, 0) : left}px`;
    live.textContent = parts.join(', ');
  };
  const draw = () => {
    width = Math.max(plot.clientWidth || 0, 240);
    if (svg) svg.remove();
    svg = node('svg', { width, height: H, viewBox: `0 0 ${width} ${H}`, class: 'ov-svg', role: 'img', tabindex: 0, 'aria-label': `${title}. ${x.chart.keys}` });
    // Recessive grid: 0, half and the top, labelled at the start.
    for (const v of levels) {
      node('line', { x1: pad.start, x2: width - pad.end, y1: yOf(v), y2: yOf(v), class: v === 0 ? 'ov-axis' : 'ov-grid' }, svg);
      const t = node('text', { x: pad.start - 8, y: yOf(v) + 4, 'text-anchor': 'end', class: 'ov-tick' }, svg);
      t.textContent = tick(v);
    }
    const ticks = days.length > 4 ? [0, Math.floor((days.length - 1) / 2), days.length - 1] : days.map((_, i) => i);
    for (const i of [...new Set(ticks)]) {
      const t = node('text', { x: xOf(i), y: H - 6, 'text-anchor': days.length === 1 ? 'middle' : i === 0 ? 'start' : i === days.length - 1 ? 'end' : 'middle', class: 'ov-tick' }, svg);
      t.textContent = dayText(days[i]);
    }
    for (const s of series) {
      // Runs of days with numbers; a lone day gets a dot.
      let d = '';
      s.values.forEach((v, i) => {
        if (!isNumber(v)) return;
        const startRun = i === 0 || !isNumber(s.values[i - 1]);
        d += `${startRun ? 'M' : 'L'}${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`;
        const endRun = i === s.values.length - 1 || !isNumber(s.values[i + 1]);
        if (startRun && endRun) node('circle', { cx: xOf(i), cy: yOf(v), r: 4, fill: s.color }, svg);
      });
      if (d) node('path', { d, fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
    }
    node('line', { class: 'ov-guide', y1: pad.top, y2: H - pad.bottom, x1: 0, x2: 0, visibility: 'hidden' }, svg);
    node('g', { class: 'ov-dots' }, svg);
    const hit = node('rect', { x: 0, y: 0, width, height: H, fill: 'transparent' }, svg);
    const pick = (clientX) => {
      const r = svg.getBoundingClientRect();
      const step = days.length > 1 ? (width - pad.start - pad.end) / (days.length - 1) : 1;
      return Math.min(days.length - 1, Math.max(0, Math.round((clientX - r.left - pad.start) / step)));
    };
    hit.addEventListener('pointermove', (e) => show(pick(e.clientX)));
    hit.addEventListener('pointerdown', (e) => show(pick(e.clientX)));
    svg.addEventListener('pointerleave', () => show(null));
    svg.addEventListener('blur', () => show(null));
    svg.addEventListener('keydown', (e) => {
      const last = days.length - 1;
      const next = { ArrowLeft: (index ?? last + 1) - 1, ArrowRight: (index ?? -1) + 1, Home: 0, End: last }[e.key];
      if (e.key === 'Escape') return show(null);
      if (next == null) return;
      e.preventDefault();
      show(Math.min(last, Math.max(0, next)));
    });
    plot.insertBefore(svg, tip);
    if (index != null) show(index);
  };
  // Drawn once it is in the page (its width is known), and again when the width changes (fold, split screen, rotate).
  if (typeof ResizeObserver === 'function') {
    const ro = new ResizeObserver(() => {
      if (Math.abs((plot.clientWidth || 0) - width) > 1) draw();
    });
    ro.observe(plot);
    observers.push(ro);
  } else {
    setTimeout(draw, 0);
  }
  // The same numbers as a table.
  const details = el('details', 'ov-table');
  details.appendChild(el('summary', null, x.chart.table));
  const wrap = el('div', 'stats-table-wrap');
  wrap.tabIndex = 0;
  const table = el('table', 'stats-table');
  const head = el('tr');
  head.appendChild(el('th', null, x.chart.date));
  for (const s of series) head.appendChild(el('th', null, s.label));
  const thead = el('thead');
  thead.appendChild(head);
  const tbody = el('tbody');
  [...days.keys()].reverse().forEach((i) => {
    const tr = el('tr');
    const th = el('th', null, f.date(days[i]));
    th.scope = 'row';
    tr.appendChild(th);
    for (const s of series) tr.appendChild(el('td', isNumber(s.values[i]) ? null : 'missing', format(s.values[i])));
    tbody.appendChild(tr);
  });
  table.appendChild(thead);
  table.appendChild(tbody);
  wrap.appendChild(table);
  details.appendChild(wrap);
  box.appendChild(details);
  return box;
}

function tiles(doc, items) {
  const el = maker(doc);
  const box = el('div', 'stats-tiles');
  for (const it of items) {
    const tile = el('div', 'stats-tile');
    tile.appendChild(el('span', 'muted', it.label));
    tile.appendChild(el('span', `stats-tile-value${it.none ? ' stats-none' : ''}`, it.value));
    if (it.sub) tile.appendChild(el('span', 'muted ov-sub', it.sub));
    box.appendChild(tile);
  }
  return box;
}

function table(doc, columns, rows) {
  const el = maker(doc);
  const wrap = el('div', 'stats-table-wrap');
  wrap.tabIndex = 0;
  const t = el('table', 'stats-table');
  const thead = el('thead');
  const hr = el('tr');
  columns.forEach((c) => hr.appendChild(el('th', null, c)));
  thead.appendChild(hr);
  const tbody = el('tbody');
  for (const r of rows) {
    const tr = el('tr');
    const th = el('th', null, r[0]);
    th.scope = 'row';
    tr.appendChild(th);
    r.slice(1).forEach((c) => tr.appendChild(el('td', c === MISSING ? 'missing' : null, c)));
    tbody.appendChild(tr);
  }
  t.appendChild(thead);
  t.appendChild(tbody);
  wrap.appendChild(t);
  return wrap;
}

function section(doc, title, cls = '') {
  const el = maker(doc);
  const s = el('section', `admin-card stats-section ${cls}`.trim());
  s.appendChild(el('h3', null, title));
  return s;
}

/** The details for one app and period: every section, in the order of the prompt. */
function renderDetails(box, d, app, x, f, money, moneyShort, doc, observers) {
  const el = maker(doc);
  const days = daysOf(d);
  const n = (v) => f.number(v);
  const grid = el('div', 'ov-sections');

  // Downloads per day (iPhone and Android).
  const dl = section(doc, x.downloads.title, 'ov-wide');
  const ios = days.map((day) => storeValue(d, 'ios', day, 'downloads'));
  const android = days.map((day) => storeValue(d, 'android', day, 'downloads'));
  dl.appendChild(el('p', 'muted stats-note', fill(x.downloads.total, { value: n(sumOf([...ios, ...android])) })));
  dl.appendChild(lineChart(doc, { title: x.downloads.title, caption: false, days, f, x, format: n, series: [
    { label: x.platforms.ios, values: ios, color: 'var(--series-1)' },
    { label: x.platforms.android, values: android, color: 'var(--series-2)' },
  ] }, observers));
  grid.appendChild(dl);

  // Active devices (Android only).
  const ac = section(doc, x.active.title);
  ac.appendChild(el('p', 'muted stats-note', x.active.note));
  const last = latest(d, 'android', 'active_devices');
  ac.appendChild(el('p', 'stats-note', last.date ? fill(x.active.latest, { value: n(last.value), date: f.date(last.date) }) : MISSING));
  ac.appendChild(lineChart(doc, { title: `${x.active.title} (${x.platforms.android})`, days, f, x, format: n, series: [
    { label: x.platforms.android, values: days.map((day) => storeValue(d, 'android', day, 'active_devices')), color: 'var(--series-2)' },
  ] }, observers));
  grid.appendChild(ac);

  // RevenueCat.
  const rc = section(doc, x.revenue.title);
  const r = isObject(d.revenue) ? d.revenue : null;
  if (app.revenuecat === false) rc.appendChild(el('p', 'stats-none', x.revenue.notUsed));
  else {
    const all = r?.current?.all?.all ?? {};
    const revDays = days.map((day) => (isNumber(r?.days?.[day]?.revenue) ? r.days[day].revenue : null));
    const nok = (v) => {
      const a = inNok(d, v);
      return a ? (a.approx ? fill(x.revenue.approx, { value: money(a.value) }) : money(a.value)) : MISSING;
    };
    const month = r?.month?.month ? f.month(r.month.month) : null;
    const subs = hasSubscriptions(app);
    const items = [
      { label: x.revenue.newCustomers, value: n(sumOf(days.map((day) => r?.days?.[day]?.new_customers))), sub: x.revenue.newCustomersSub },
      subs && { label: x.revenue.trials, value: n(all.active_trials) },
      subs && { label: x.revenue.subscriptions, value: n(all.active_subscriptions) },
      { label: x.revenue.revenuePeriod, value: nok(sumOf(revDays)) },
      { label: fill(x.revenue.revenueMonth, { month: month ?? '' }).trim(), value: nok(r?.month?.revenue) },
      subs && { label: x.revenue.mrr, value: nok(all.mrr) },
    ].filter(Boolean).map((it) => ({ ...it, none: it.value === MISSING }));
    rc.appendChild(tiles(doc, items));
    const notes = [x.revenue.newCustomersNote, subs && r?.asOf ? fill(x.revenue.snapshot, { date: f.date(r.asOf) }) : null, r?.note === 'includes_own_purchases' ? x.revenue.ownPurchases : null, reasonText(r?.reason, x)].filter(Boolean);
    for (const t of notes) rc.appendChild(el('p', 'muted stats-note', t));
    const revNok = revDays.map((v) => inNok(d, v)?.value ?? null);
    rc.appendChild(lineChart(doc, { title: x.revenue.chart, days, f, x, format: (v) => (isNumber(v) ? money(v) : MISSING), tick: (v) => moneyShort(v), series: [{ label: x.revenue.chart, values: revNok, color: 'var(--series-1)' }] }, observers));
  }
  grid.appendChild(rc);

  // App Store analytics (App Store and Google Play side by side).
  const an = section(doc, x.analytics.title);
  an.appendChild(el('p', 'muted stats-note', x.analytics.note));
  // Each column says the last day that store has delivered numbers for, so the sums can be checked against the store's own page.
  const column = (store, p) => {
    const day = newestDay(d.stores?.[p]?.days);
    return day ? fill(x.analytics.columnUntil, { store, date: f.date(day) }) : store;
  };
  an.appendChild(table(doc, [x.analytics.metric, column(x.analytics.appStore, 'ios'), column(x.analytics.googlePlay, 'android')], analyticsRows(d).map((row) => [x.analytics.metrics[row.metric] ?? row.metric, n(row.ios), n(row.android)])));
  for (const t of [x.analytics.pageViewsUnique, x.analytics.pageViewsAll]) an.appendChild(el('p', 'muted stats-note', t));
  grid.appendChild(an);

  // Signed-in users.
  const us = section(doc, x.users.title);
  const u = d.users;
  if (u === USERS_NOT_APPLICABLE) {
    us.appendChild(tiles(doc, [{ label: x.users.total, value: x.users.notApplicable, none: true }]));
    us.appendChild(el('p', 'muted stats-note', x.users.noSignIn));
  } else if (isObject(u) && 'error' in u) {
    us.appendChild(tiles(doc, [{ label: x.users.total, value: MISSING, none: true }]));
    us.appendChild(el('p', 'muted stats-note', u.error === 'not_configured' ? x.users.notConfigured : x.users.failed));
  } else {
    us.appendChild(tiles(doc, [
      { label: x.users.total, value: n(u?.total), none: !isNumber(u?.total) },
      { label: x.users.newInPeriod, value: n(u?.newInPeriod), none: !isNumber(u?.newInPeriod) },
    ]));
  }
  grid.appendChild(us);

  // Top countries.
  const co = section(doc, x.countries.title);
  const rows = countryRows(d);
  if (rows.length) {
    co.appendChild(el('p', 'muted stats-note', x.countries.note));
    co.appendChild(table(doc, [x.countries.country, x.platforms.ios, x.platforms.android, x.countries.total], rows.map((c) => [c.code === 'ZZ' ? x.countries.other : f.country(c.code), n(c.ios), n(c.android), n(c.total)])));
  } else co.appendChild(el('p', 'stats-none', x.countries.none));
  grid.appendChild(co);

  // Status per source, with the day the numbers are for.
  const so = section(doc, x.sources.title, 'ov-wide');
  const src = sourceRows(d);
  // One block per source (fits a phone): its name and status, then the day its numbers are for and when it was fetched.
  const listEl = el('ul', 'ov-sources');
  for (const s of src.rows) {
    const li = el('li', 'ov-source');
    const top = el('div', 'ov-source-top');
    top.appendChild(el('strong', null, x.sources.names[s.id] ?? s.id));
    top.appendChild(el('span', `ov-source-state ov-${s.state}`, sourceStateText(s, x)));
    li.appendChild(top);
    const dl2 = el('dl', 'ov-source-facts');
    for (const [k, v] of [[x.sources.lastDay, s.lastDay ? f.date(s.lastDay) : MISSING], [x.sources.fetchedAt, s.fetchedAt ? f.dateTime(s.fetchedAt) : MISSING]]) {
      const item = el('div');
      item.appendChild(el('dt', null, k));
      item.appendChild(el('dd', null, v));
      dl2.appendChild(item);
    }
    li.appendChild(dl2);
    listEl.appendChild(li);
  }
  so.appendChild(listEl);
  if (src.derived) so.appendChild(el('p', 'muted stats-note', x.sources.derived));
  grid.appendChild(so);

  box.appendChild(grid);
}

/** The server's error as text (the overview's own Norwegian texts). */
export function errorText(j, x) {
  const e = x.errors;
  if (j.status === 401) return e.signedOut;
  if (j.error === 'stats_not_configured') return `${e.statsNotConfigured} ${(j.missing ?? []).join(', ')}`;
  if (j.error === 'source_refused') return e.sourceRefused;
  if (j.error === 'source' || j.error === 'source_timeout') return `${e.sourceFailed}${j.code ? ` (${j.code})` : ''}`;
  if (!j.status) return e.offline;
  return `${e.failed} (HTTP ${j.status}${j.code ? ` · ${j.code}` : ''})`;
}

/**
 * The whole overview into box. opts: texts (i18n/admin/<lang>.json), lang, call (the page's POST to /api/admin),
 * apps (the website's apps by stats id: their website id, name, icon, approval, usage), statsTexts + eventNames (for PlanTravel's usage
 * section, the same texts as /admin/<app> in this language). Returns { reload }.
 */
export function mountOverview(box, opts, doc = document, win = window) {
  const { texts: x, lang, call, apps: web = {}, statsTexts, eventNames = {} } = opts;
  const el = maker(doc);
  const f = { ...formatters(lang), lang };
  const money = (v) => f.money(v, 'NOK');
  // The y axis of a money chart: whole kroner.
  const short = new Intl.NumberFormat(lang, { style: 'currency', currency: 'NOK', maximumFractionDigits: 0 });
  const moneyShort = (v) => (isNumber(v) ? short.format(v) : MISSING);
  const cache = new Map();
  let observers = [];
  let list = null;
  let chosen = null;
  let range = '30d';

  // The website's id of an app (?app=, /admin/<id>): from data/apps.json, else the stats id with «-».
  const webId = (statsId) => web[statsId]?.id ?? String(statsId).replace(/_/g, '-');
  const params = () => new URLSearchParams(win.location.search);
  const fromUrl = () => {
    const p = params();
    range = RANGES.includes(p.get('range')) ? p.get('range') : '30d';
    return p.get('app');
  };
  const toUrl = (push) => {
    const p = params();
    p.set('app', webId(chosen.id));
    if (range === '30d') p.delete('range');
    else p.set('range', range);
    const url = `${win.location.pathname}?${p.toString()}`;
    if (push) win.history.pushState({ app: chosen.id, range }, '', url);
    else win.history.replaceState({ app: chosen.id, range }, '', url);
  };
  /** One app's numbers for a period, fetched once while the page is open (a failure is fetched again next time). */
  const numbers = (id, r) => {
    const key = `${id}:${r}`;
    if (!cache.has(key)) {
      const p = call({ action: 'overview', app: id, range: r }).then(
        (j) => (j.status === 200 ? { data: j.data } : { error: j }),
        () => ({ error: { status: 0 } }),
      );
      cache.set(key, p);
      p.then((res) => { if (res.error) cache.delete(key); });
    }
    return cache.get(key);
  };

  box.textContent = '';
  box.appendChild(el('h2', null, x.heading));
  const note = el('p', 'muted stats-note');
  note.hidden = true;
  box.appendChild(note);
  const row = el('div', 'ov-cards');
  row.setAttribute('role', 'tablist');
  row.setAttribute('aria-label', x.appsLabel);
  box.appendChild(row);
  const panel = el('div', 'ov-panel');
  panel.id = 'ov-panel';
  panel.setAttribute('role', 'tabpanel');
  panel.tabIndex = -1;
  box.appendChild(panel);
  const status = el('p', 'admin-card muted', x.loadingApps);
  panel.appendChild(status);
  const cards = {};

  const failedLine = (target, j, again) => {
    target.textContent = '';
    const p = el('p', 'admin-card muted', errorText(j, x));
    p.setAttribute('role', 'alert');
    const b = el('button', 'btn ghost', x.retry);
    b.type = 'button';
    b.addEventListener('click', again);
    p.appendChild(doc.createElement('br'));
    p.appendChild(b);
    target.appendChild(p);
  };

  const fillCard = (app) => {
    const c = cards[app.id];
    c.body.textContent = '';
    c.body.setAttribute('aria-busy', 'true');
    const line = (label, value, sub, none) => {
      const item = el('div', 'ov-card-item');
      item.appendChild(el('span', 'ov-card-label', label));
      item.appendChild(el('span', `ov-card-value${none ? ' ov-none' : ''}`, value));
      if (sub) item.appendChild(sub);
      c.body.appendChild(item);
    };
    line(x.card.downloads, '…');
    numbers(app.id, '30d').then((res) => {
      c.body.textContent = '';
      c.body.removeAttribute('aria-busy');
      if (res.error) {
        line(x.card.downloads, MISSING, el('span', 'ov-card-sub', errorText(res.error, x)), true);
        return;
      }
      const m = cardModel(res.data);
      const dl = m.downloads;
      let sub = null;
      if (dl.until) {
        sub = el('span', 'ov-card-sub');
        if (isNumber(dl.change)) {
          const dir = dl.change > 0 ? 'up' : dl.change < 0 ? 'down' : 'same';
          const trend = el('span', 'ov-card-trend');
          const arrow = el('span', `ov-trend ov-${dir}`, dir === 'up' ? '▲' : dir === 'down' ? '▼' : '▬');
          arrow.setAttribute('aria-hidden', 'true');
          trend.appendChild(arrow);
          const change = dl.previous > 0
            ? new Intl.NumberFormat(lang, { style: 'percent', maximumFractionDigits: 0, signDisplay: 'exceptZero' }).format(dl.change / dl.previous)
            : new Intl.NumberFormat(lang, { signDisplay: 'exceptZero' }).format(dl.change);
          trend.appendChild(doc.createTextNode(` ${x.card[dir]} ${fill(x.card.vsPrevious, { change, previous: f.number(dl.previous) })}`));
          sub.appendChild(trend);
        } else sub.appendChild(el('span', null, x.card.noCompare));
        // The last day each store has delivered numbers for (they come late, each on its own day).
        const until = storesUntil(res.data);
        const stores = [[x.analytics.appStore, until.ios], [x.analytics.googlePlay, until.android]].filter(([, day]) => day).map(([store, day]) => fill(x.card.untilStore, { store, date: f.date(day) }));
        sub.appendChild(el('span', 'ov-card-until', fill(x.card.downloadsUntil, { stores: stores.join(', ') })));
      }
      line(x.card.downloads, f.number(dl.current), sub, !isNumber(dl.current));
      const ad = m.activeDevices;
      line(`${x.card.activeDevices} (${x.platforms.android})`, f.number(ad.value), null, !isNumber(ad.value));
      const rm = m.revenueMonth;
      const label = fill(x.card.revenueMonth, { month: rm.month ? f.month(rm.month) : '' }).trim();
      if (app.revenuecat === false) line(label, MISSING, el('span', 'ov-card-sub', x.revenue.notUsed), true);
      else line(label, rm.amount ? (rm.amount.approx ? fill(x.revenue.approx, { value: money(rm.amount.value) }) : money(rm.amount.value)) : MISSING, null, !rm.amount);
    });
  };

  const showApp = () => {
    for (const o of observers) o.disconnect();
    observers = [];
    for (const [id, c] of Object.entries(cards)) {
      const on = id === chosen.id;
      c.button.setAttribute('aria-selected', String(on));
      c.button.tabIndex = on ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', cards[chosen.id].button.id);
    panel.textContent = '';
    const app = chosen;
    const w = web[app.id] ?? null;
    const head = el('div', 'ov-head');
    const h = el('div', 'admin-app-head');
    if (w?.icon) {
      const img = el('img', 'app-icon');
      img.src = w.icon;
      img.alt = '';
      img.width = 48;
      img.height = 48;
      h.appendChild(img);
    }
    h.appendChild(el('h3', 'ov-app-name', app.name));
    head.appendChild(h);
    if (w) {
      const links = el('div', 'ov-links');
      if (w.approval) {
        const a = el('a', 'btn primary', x.links.approval);
        a.href = `/admin/${webId(app.id)}`;
        links.appendChild(a);
      }
      const a = el('a', 'btn ghost', x.links.appPage);
      a.href = `/admin/${webId(app.id)}`;
      links.appendChild(a);
      head.appendChild(links);
    }
    panel.appendChild(head);
    // The period: the last 30 days or since launch.
    const per = el('div', 'ov-range');
    const group = el('div', 'stats-switch');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', x.range.label);
    for (const r of RANGES) {
      const b = el('button', 'stats-switch-btn', x.range[r]);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(r === range));
      b.addEventListener('click', () => {
        if (r === range) return;
        range = r;
        toUrl(true);
        showApp();
        const again = panel.querySelector(`.ov-range [data-range="${r}"]`);
        if (again) again.focus();
      });
      b.setAttribute('data-range', r);
      group.appendChild(b);
    }
    per.appendChild(group);
    const periodText = el('p', 'stats-period');
    per.appendChild(periodText);
    const rangeNote = el('p', 'muted stats-note');
    rangeNote.hidden = true;
    per.appendChild(rangeNote);
    panel.appendChild(per);
    const details = el('div', 'ov-details');
    details.setAttribute('aria-busy', 'true');
    details.appendChild(el('p', 'admin-card muted', x.loading));
    panel.appendChild(details);
    const usage = w?.usage ? el('div', 'ov-usage') : null;
    if (usage) panel.appendChild(usage);
    const wanted = `${app.id}:${range}`;
    numbers(app.id, range).then((res) => {
      if (`${chosen.id}:${range}` !== wanted) return; // another card was chosen meanwhile
      details.removeAttribute('aria-busy');
      details.textContent = '';
      if (res.error) return failedLine(details, res.error, showApp);
      const d = res.data;
      const p = d.period;
      periodText.textContent = p?.from && p?.to ? plural(x.range, 'text', isNumber(p.days) ? p.days : daysOf(d).length, lang, { from: f.date(p.from), to: f.date(p.to) }) : MISSING;
      // Before Saldo publishes «range», the answer is always the last 30 days: said so, never shown as «since launch».
      if (range === 'all' && d.range !== 'all') {
        rangeNote.textContent = x.range.notYet;
        rangeNote.hidden = false;
      }
      renderDetails(details, d, app, x, f, money, moneyShort, doc, observers);
    });
    if (usage) mountUsage(usage, w);
  };

  /** PlanTravel's usage numbers from its own server (the same section as on /admin/plantravel, with the test switch). */
  const mountUsage = (target, w) => {
    const u = statsTexts;
    target.appendChild(el('h3', 'ov-usage-title', x.plantravel.title));
    target.appendChild(el('p', 'muted stats-note', x.plantravel.note));
    const label = el('label', 'admin-toggle');
    const input = el('input');
    input.type = 'checkbox';
    input.setAttribute('role', 'switch');
    label.appendChild(input);
    label.appendChild(el('span', null, x.plantravel.includeTest));
    target.appendChild(label);
    const stats = el('div', 'admin-stats');
    stats.setAttribute('aria-live', 'polite');
    target.appendChild(stats);
    const load = () => {
      stats.textContent = '';
      stats.appendChild(el('p', 'admin-card muted', x.loading));
      stats.setAttribute('aria-busy', 'true');
      call({ action: 'stats', app: w.id, includeTest: input.checked }).then((j) => {
        stats.removeAttribute('aria-busy');
        if (j.status !== 200) return failedLine(stats, j, load);
        if (!j.data) {
          stats.textContent = '';
          stats.appendChild(el('p', 'admin-card muted', MISSING));
          return;
        }
        mountStats(stats, j.data, u, lang, eventNames[w.id] ?? {}, {}, doc);
      }, () => failedLine(stats, { status: 0 }, load));
    };
    input.addEventListener('change', load);
    load();
  };

  const choose = (id, push) => {
    const app = list.find((a) => a.id === id) ?? list[0];
    chosen = app;
    toUrl(push);
    showApp();
  };

  const buildCards = () => {
    row.textContent = '';
    list.forEach((app) => {
      const w = web[app.id] ?? null;
      const b = el('button', 'ov-card');
      b.type = 'button';
      b.id = `ov-tab-${app.id}`;
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', panel.id);
      const top = el('span', 'ov-card-head');
      if (w?.icon) {
        const img = el('img', 'ov-card-icon');
        img.src = w.icon;
        img.alt = '';
        img.width = 40;
        img.height = 40;
        top.appendChild(img);
      } else {
        const ph = el('span', 'ov-card-icon ov-card-letter', app.name.slice(0, 1));
        ph.setAttribute('aria-hidden', 'true');
        top.appendChild(ph);
      }
      top.appendChild(el('strong', 'ov-card-name', app.name));
      b.appendChild(top);
      const body = el('span', 'ov-card-body');
      b.appendChild(body);
      b.addEventListener('click', () => {
        if (chosen?.id === app.id) return;
        choose(app.id, true);
      });
      // Arrow keys move between the cards (tabs), start/end follow the reading direction.
      b.addEventListener('keydown', (e) => {
        const i = list.findIndex((a) => a.id === app.id);
        const rtl = win.getComputedStyle(row).direction === 'rtl';
        const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, Home: -i, End: list.length - 1 - i }[e.key];
        if (step == null) return;
        e.preventDefault();
        const next = list[(i + step + list.length) % list.length];
        cards[next.id].button.focus();
        choose(next.id, true);
      });
      cards[app.id] = { button: b, body };
      row.appendChild(b);
      fillCard(app);
    });
  };

  const start = () => {
    panel.textContent = '';
    panel.appendChild(status);
    call({ action: 'overviewApps' }).then((j) => {
      if (j.status !== 200) return failedLine(panel, j, start);
      list = Array.isArray(j.apps) ? j.apps : [];
      note.textContent = j.fallback ? x.fallbackNote : '';
      note.hidden = !j.fallback;
      if (!list.length) {
        panel.textContent = '';
        panel.appendChild(el('p', 'admin-card muted', x.noApps));
        return;
      }
      buildCards();
      const asked = fromUrl();
      const hit = list.find((a) => webId(a.id) === asked || a.id === asked);
      choose((hit ?? list[0]).id, false);
      const c = cards[chosen.id].button;
      if (c.scrollIntoView) c.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }, () => failedLine(panel, { status: 0 }, start));
  };

  // Back / forward in the browser: the app and period from the address.
  win.addEventListener('popstate', () => {
    if (!list) return;
    const asked = fromUrl();
    const hit = list.find((a) => webId(a.id) === asked) ?? list[0];
    chosen = hit;
    showApp();
  });
  // Back online: what failed is fetched again.
  win.addEventListener('online', () => {
    if (!list) return start();
    list.forEach(fillCard);
    if (chosen) showApp();
  });
  start();
  return { reload: start };
}
