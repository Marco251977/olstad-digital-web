// Road to Nordkapp's own words for the menus and buttons its pages name (Settings, About the game, User ID, Restore
// purchase …) – ONE source: the game's i18n/<lang>.po (the game does not use app-core). Copied here as
// data/road-to-nordkapp-labels.json, so the pages say exactly what the game shows; never typed in on the website.
//   node scripts/sync-road-to-nordkapp.mjs          write the file from the game's repo
//   node scripts/sync-road-to-nordkapp.mjs --check  stop (exit 1) when the copy differs from the game; when the game's
//                                                   repo is not on this machine (e.g. Vercel), say so and pass
// The .po files are read with `git show <ref>:i18n/<lang>.po` – the game's checkout is never touched. Ref:
// ROAD_TO_NORDKAPP_REF, else main. Repo: ROAD_TO_NORDKAPP_REPO, else ~/Utvikling/road-to-nordkapp.
// Polar Playground (1.1) has its own i18n/playground/<lang>.po: read from the same ref when it is there, else from
// ROAD_TO_NORDKAPP_PLAYGROUND_REF (default polar-playground, the branch 1.1 is built from until it is merged).
// The sentence on the front-page card (`about`) is the game's own Google Play short description, docs/butikk/<lang>.json
// google_play.short – ONE source with the store listing, like Saldo Pocket's (data/app-texts.json).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CORE_LANGUAGES } from 'app-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const TARGET = 'data/road-to-nordkapp-labels.json';
const repo = process.env.ROAD_TO_NORDKAPP_REPO ?? path.join(os.homedir(), 'Utvikling/road-to-nordkapp');
const ref = process.env.ROAD_TO_NORDKAPP_REF ?? 'main';
// The placeholder on the website ({{settings}}) → the game's key (tr("SETTINGS")).
const KEYS = {
  settings: 'SETTINGS',
  about: 'ABOUT',
  userId: 'USER_ID',
  journey: 'GROUP_JOURNEY',
  restore: 'PURCHASE_RESTORE',
  route: 'MENU_ROUTE',
  fullRoadtrip: 'PURCHASE_TITLE',
  purchaseDesc: 'PURCHASE_DESC',
};
// Polar Playground's buttons and boards (i18n/playground/<lang>.po).
const PLAYGROUND_KEYS = {
  pgName: 'PLAYGROUND_NAME',
  pgShare: 'PG_SHARE',
  pgSendFriend: 'PG_SEND_FRIEND',
  pgAccept: 'PG_ACCEPT',
  pgDelete: 'PG_FRIEND_DELETE',
  pgReset: 'PG_RESET_RECORDS',
  pgFriends: 'PG_TAB_FRIENDS',
  pgMine: 'PG_TAB_MINE',
};
const playgroundFallback = process.env.ROAD_TO_NORDKAPP_PLAYGROUND_REF ?? 'polar-playground';

/** msgid → msgstr (strings on several lines joined, escapes read). */
function parsePo(text) {
  const out = {};
  const unquote = (line) => JSON.parse(line.trim());
  let id = null;
  let field = null;
  let value = '';
  const flush = () => {
    if (field === 'msgstr' && id) out[id] = value;
  };
  for (const line of text.split('\n')) {
    const m = line.match(/^(msgid|msgstr)\s+(".*")\s*$/);
    if (m) {
      if (m[1] === 'msgid') {
        flush();
        id = null;
      } else id = value;
      field = m[1];
      value = unquote(m[2]);
    } else if (/^\s*".*"\s*$/.test(line) && field) value += unquote(line);
    else {
      flush();
      field = null;
      id = null;
      value = '';
    }
  }
  flush();
  return out;
}

const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const has = (r, file) => {
  try {
    git('cat-file', '-e', `${r}:${file}`);
    return true;
  } catch {
    return false;
  }
};
const pick = (po, keys, file) =>
  Object.entries(keys).map(([name, key]) => {
    if (!po[key]) throw new Error(`Road to Nordkapp ${file}: no ${key}`);
    return [name, po[key]];
  });

function build() {
  if (!fs.existsSync(path.join(repo, '.git'))) return null;
  const pgRef = has(ref, 'i18n/playground/en.po') ? ref : playgroundFallback;
  const sha = git('rev-parse', '--short', ref).trim() + (pgRef === ref ? '' : `, ${pgRef} ${git('rev-parse', '--short', pgRef).trim()}`);
  const labels = {};
  const about = {};
  for (const { code } of CORE_LANGUAGES) {
    about[code] = JSON.parse(git('show', `${ref}:docs/butikk/${code}.json`)).google_play?.short;
    if (!about[code]) throw new Error(`Road to Nordkapp docs/butikk/${code}.json: no google_play.short`);
    const po = parsePo(git('show', `${ref}:i18n/${code}.po`));
    const pg = parsePo(git('show', `${pgRef}:i18n/playground/${code}.po`));
    labels[code] = Object.fromEntries([...pick(po, KEYS, `i18n/${code}.po`), ...pick(pg, PLAYGROUND_KEYS, `i18n/playground/${code}.po`)]);
  }
  return { sha, text: JSON.stringify({ generatedBy: 'olstad-digital-web scripts/sync-road-to-nordkapp.mjs from road-to-nordkapp i18n/*.po and docs/butikk/*.json', about, labels }, null, 2) + '\n' };
}

const found = build();
const target = path.join(root, TARGET);
if (found === null) {
  console.log(`Road to Nordkapp labels: the game's repo is not here (${repo}) – copy not checked.`);
  process.exit(0);
}
if (process.argv.includes('--check')) {
  const copy = fs.existsSync(target) ? fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n') : null;
  if (copy !== found.text) {
    console.error(`Road to Nordkapp labels: ${TARGET} differs from the game's ${ref} (${found.sha}) – run node scripts/sync-road-to-nordkapp.mjs`);
    process.exit(1);
  }
  console.log(`Road to Nordkapp labels OK (same as ${ref} ${found.sha}).`);
} else {
  fs.writeFileSync(target, found.text);
  console.log(`Wrote ${TARGET} from road-to-nordkapp ${ref} (${found.sha}).`);
}
