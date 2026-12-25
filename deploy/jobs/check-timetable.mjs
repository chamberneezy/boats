// Timetable check (owner, 2026-12-25, after riders were missing boats for days: Lake Zurich's small
// lake cruises, cut by low-water rules that outlived the timetable year, and CGN's 12:30 Ouchy -
// Montreux, a through boat the build split in two). Run by deploy/jobs/publish.sh after a publish,
// once a Swiss day (the first publish, 06:00).
//
// It compares what Lacus publishes with the official timetable (transport.opendata.ch, the public
// API riders' searches never call):
//   - every pier riders can pick (about 265), today and tomorrow: its departures (the stationboard)
//     against all our packages that hold it (a Three-Lakes pier is on two lakes' lists): boats the
//     official timetable has and Lacus doesn't, and Swiss boats Lacus shows that it doesn't have;
//   - every popular trip of the guides, both ways (206 pairs), today: direct boats the official
//     timetable offers and Lacus's search (the one every platform ports) doesn't.
// A missing boat that one of our own rules removes (src/data/serviceChanges.json, or an automatic
// change) is reported apart, naming the rule, so a rule that no longer matches the operator shows.
// New findings are logged as one WARNING with `lacusAlert: "timetable-check"`, which the Cloud
// Monitoring alert "Lacus: something to review" emails; each is reported once and again only after
// 14 days without it (ops/timetable-check-state.json keeps them, and every open one).
//
// The API is shared by thousands of applications and has no fixed quota, but throttles clients that
// repeat questions (its docs, read 2026-12-25). So: each question once a day, one call at a time
// about a second apart, a pause on 429/5xx, a stop after 5 refusals in a row, and at most
// MAX_CALLS calls and MAX_MINUTES minutes; whatever that leaves unchecked is named in the report.
//
// node deploy/jobs/check-timetable.mjs [--dry-run] [--force] [--days=2] [--lakes=lake-geneva,lake-zurich]
// CHECK_DATA=<folder of npm run build:data output> checks local packages before they are published.
import { readdirSync, readFileSync } from 'node:fs';
import { createSearchIndex, findDepartures, findItineraries } from '../../src/timetable/search.ts';
import { popularRoutes } from '../../src/places.ts';
import { DRY, USER_AGENT, log, readObject, writeObject } from './lib.mjs';

const BUCKET_URL = 'https://storage.googleapis.com/lacus-data/';
const DATA = process.env.CHECK_DATA ? `${process.env.CHECK_DATA.replace(/\/$/, '')}/` : BUCKET_URL;
const LAKE_IDS = process.argv.find((arg) => arg.startsWith('--lakes='))?.slice(8).split(',');
const API = 'https://transport.opendata.ch/v1';
const STATE = 'ops/timetable-check-state.json';
const FORCE = process.argv.includes('--force');
const DAYS = Number(process.argv.find((arg) => arg.startsWith('--days='))?.slice(7) ?? 2);
const QUIET_DAYS = 14; // a finding is reported again after this many days without it
const SPACING_MS = 800; // between API calls
const MAX_CALLS = Number(process.env.CHECK_MAX_CALLS ?? 1000); // a day; about 740 are needed (the variable is for testing)
const MAX_MINUTES = 20; // the publish job may run 30 minutes, the publish itself takes about 6
const MAX_REFUSALS_IN_A_ROW = 5;

const root = new URL('../../', import.meta.url);
const directory = JSON.parse(readFileSync(new URL('src/data/directory.json', root), 'utf8'));
const manualChanges = JSON.parse(readFileSync(new URL('src/data/serviceChanges.json', root), 'utf8')).changes;
const guidesDir = new URL('src/content/lakes/', root);
const routes = popularRoutes(
  readdirSync(guidesDir)
    .filter((file) => file.endsWith('.en.md'))
    .map((file) => ({ lakeId: file.slice(0, -'.en.md'.length), markdown: readFileSync(new URL(file, guidesDir), 'utf8') })),
);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const hm = (sec) => `${String(Math.floor(sec / 3600)).padStart(2, '0')}:${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}`;
const swissDate = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(new Date(ms));
const DAY_MS = 86_400_000;
const isoWeekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
// A trip from Switzerland's feed; the German boats ("de:") and the Konstanz ferry ("ferry:") come
// from other sources the API doesn't have, so they are never "extra".
const swissTrip = (tripId) => !tripId.startsWith('de:') && !tripId.startsWith('ferry:');

const fetchJson = async (url) => {
  if (!/^https?:/.test(url)) return JSON.parse(readFileSync(url, 'utf8'));
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
};

const startedAt = Date.now();
let apiCalls = 0;
let apiFailures = 0;
let refusalsInARow = 0;
let stopReason = null; // set once the budget is spent or the API keeps refusing: no more calls
async function api(path) {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!stopReason && apiCalls >= MAX_CALLS) stopReason = `the daily budget of ${MAX_CALLS} calls was spent`;
    if (!stopReason && Date.now() - startedAt > MAX_MINUTES * 60_000) stopReason = `the ${MAX_MINUTES}-minute limit was reached`;
    if (!stopReason && refusalsInARow >= MAX_REFUSALS_IN_A_ROW) stopReason = `the API refused ${MAX_REFUSALS_IN_A_ROW} calls in a row (busy or throttling)`;
    if (stopReason) return null;
    await sleep(attempt ? 30_000 * attempt : SPACING_MS);
    apiCalls++;
    try {
      const response = await fetch(`${API}${path}`, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(30_000) });
      if (response.status === 429 || response.status >= 500) {
        refusalsInARow++;
        continue;
      }
      refusalsInARow = 0;
      if (!response.ok) break;
      return await response.json();
    } catch {
      refusalsInARow++;
    }
  }
  apiFailures++;
  return null;
}

/** Our own rules that change `line` on `lake` that day: what explains a boat we don't show. */
function rulesFor(changes, lakes, line, date) {
  return changes.filter(
    (c) => lakes.includes(c.lake) && c.line === line && date >= c.from && (c.until === null || date <= c.until) && (!c.weekdays || c.weekdays.includes(isoWeekday(date))),
  );
}
const ruleName = (c) => (c.auto ? `automatic change ${c.auto}` : `serviceChanges.json ${c.line} from ${c.from}${c.until ? ` until ${c.until}` : ''}`);

/** What the search offers riders from `from` to `to` that day, as "HH:MM>HH:MM" (the platforms all port it). */
function searchTrips(index, from, to, date) {
  return new Set(
    findItineraries(index, { from, to, date, afterSec: 0, limit: 200 })
      .filter((it) => it.departureSec < 86_400)
      .map((it) => `${hm(it.departureSec)}>${hm(it.arrivalSec)}`),
  );
}

async function main() {
  const today = swissDate(Date.now());
  const state = (await readObject(STATE)) ?? { seen: {} };
  if (state.day === today && !FORCE) {
    log('INFO', `Timetable check: already ran today (${today})`);
    return;
  }
  const dates = Array.from({ length: DAYS }, (_, i) => swissDate(Date.now() + i * DAY_MS));
  const auto = await fetchJson(`${BUCKET_URL}ops/auto-changes.json`).catch(() => ({ changes: [] }));
  const changes = [...manualChanges, ...(auto.changes ?? [])];

  const findings = new Map(); // key (no date) -> text
  const add = (kind, key, text) => findings.set(`${kind}|${key}`, `${text}`);
  const unchecked = []; // what the budget left out, named in the report

  // Every lake's package, and for each pier riders can pick, the packages that hold it.
  const lakes = [];
  for (const lake of directory.lakes.filter((l) => !LAKE_IDS || LAKE_IDS.includes(l.id))) {
    const manifest = await fetchJson(`${DATA}${lake.id}/manifest.json`);
    const pkg = await fetchJson(`${DATA}${lake.id}/${manifest.timetable.path}`);
    lakes.push({ lake, pkg, index: createSearchIndex(pkg) });
  }
  const names = new Map(lakes.flatMap(({ pkg }) => pkg.stops.map((s) => [s.id, s.shortName])));
  const name = (id) => names.get(id) ?? id;
  const piers = new Map(); // pier id -> lakes (with packages) holding it
  for (const entry of lakes) {
    const stops = new Set(entry.pkg.stops.map((s) => s.id));
    for (const pier of directory.pierLists[entry.lake.piers] ?? []) {
      if (stops.has(pier.id)) piers.set(pier.id, [...(piers.get(pier.id) ?? []), entry]);
    }
  }

  const piersChecked = piers.size;
  // 1. Every pier's departures, today and tomorrow.
  for (const date of dates) {
    for (const [pier, holders] of piers) {
      const inDate = holders.filter(({ pkg }) => date >= pkg.validFrom && date <= pkg.validUntil);
      if (!inDate.length) continue;
      const board = await api(`/stationboard?id=${pier}&transportations[]=ship&datetime=${date}%2000:00&limit=300`);
      if (!board) {
        unchecked.push(`${name(pier)} ${date}`);
        continue;
      }
      const lakeIds = inDate.map(({ lake }) => lake.id);
      const lakeNames = inDate.map(({ lake }) => lake.name).join(' / ');
      const official = new Map(); // "HH:MM line" -> { line, to }
      for (const entry of board.stationboard ?? []) {
        const departure = entry.stop?.departure;
        if (!departure?.startsWith(date)) continue;
        official.set(`${departure.slice(11, 16)} ${entry.number}`, { line: entry.number, to: entry.to });
      }
      const ours = new Map();
      for (const { index } of inDate) {
        for (const d of findDepartures(index, { from: pier, date, afterSec: 0, limit: 1000 })) {
          if (d.departureSec < 86_400) ours.set(`${hm(d.departureSec)} ${d.line}`, d);
        }
      }
      for (const [key, { line, to }] of official) {
        if (ours.has(key)) continue;
        const rules = rulesFor(changes, lakeIds, line, date);
        const where = `${lakeNames}, ${name(pier)}: the ${key.slice(0, 5)} boat (line ${line}, to ${to})`;
        if (rules.length) add('removed', `${pier}|${key}`, `${where} is removed by our rule (${rules.map(ruleName).join('; ')})`);
        else add('missing', `${pier}|${key}`, `${where} is in the official timetable but not in Lacus (${date})`);
      }
      for (const [key, d] of ours) {
        if (official.has(key) || !swissTrip(d.tripId)) continue;
        add('extra', `${pier}|${key}`, `${lakeNames}, ${name(pier)}: Lacus shows a ${key.slice(0, 5)} boat (line ${d.line}, to ${name(d.destinationStopId)}) the official timetable doesn't have (${date})`);
      }
    }
  }

  // 2. Each popular trip, today: what the search offers riders against the official direct boats.
  const date = dates[0];
  for (const { lake, pkg, index } of lakes) {
    if (date < pkg.validFrom || date > pkg.validUntil) continue;
    for (const route of routes.filter((r) => r.lakeId === lake.id)) {
      const answer = await api(`/connections?from=${route.from}&to=${route.to}&date=${date}&time=00:00&limit=16&transportations[]=ship`);
      if (!answer) {
        unchecked.push(`${name(route.from)} - ${name(route.to)} ${date}`);
        continue;
      }
      const ours = searchTrips(index, route.from, route.to, date);
      for (const c of answer.connections ?? []) {
        const journeys = c.sections.filter((s) => s.journey);
        if (journeys.length !== 1 || c.sections.length !== 1 || !c.from.departure?.startsWith(date)) continue;
        if (c.from.station?.id !== route.from || c.to.station?.id !== route.to) continue;
        const key = `${c.from.departure.slice(11, 16)}>${c.to.arrival.slice(11, 16)}`;
        if (ours.has(key)) continue;
        const line = journeys[0].journey.number;
        const rules = rulesFor(changes, [lake.id], line, date);
        const where = `${lake.name}, ${name(route.from)} to ${name(route.to)}: the direct boat ${key.replace('>', ' - ')} (line ${line})`;
        if (rules.length) add('removed', `${route.from}>${route.to}|${key}`, `${where} is removed by our rule (${rules.map(ruleName).join('; ')})`);
        else add('missing', `${route.from}>${route.to}|${key}`, `${where} is in the official timetable but not in Lacus (${date})`);
      }
    }
  }

  // Report what is new: not seen in the last QUIET_DAYS days.
  const seen = state.seen ?? {};
  const cutoff = swissDate(Date.now() - QUIET_DAYS * DAY_MS);
  const fresh = [...findings.keys()].filter((key) => !seen[key] || seen[key] < cutoff);
  for (const key of findings.keys()) seen[key] = today;
  for (const key of Object.keys(seen)) if (seen[key] < cutoff) delete seen[key];

  // Days running on which part of the check could not be done (budget, time or a refusing API).
  const incompleteDays = unchecked.length ? (state.incompleteDays ?? 0) + 1 : 0;
  const coverage = unchecked.length
    ? ` NOT CHECKED (${unchecked.length}${stopReason ? `, ${stopReason}` : ', the API failed for these'}): ${unchecked.slice(0, 15).join('; ')}${unchecked.length > 15 ? `; and ${unchecked.length - 15} more` : ''}.`
    : '';
  const byKind = (kind, keys) => keys.filter((key) => key.startsWith(`${kind}|`)).map((key) => findings.get(key));
  const freshMissing = byKind('missing', fresh);
  const freshRemoved = byKind('removed', fresh);
  const freshExtra = byKind('extra', fresh);
  const open = { missing: byKind('missing', [...findings.keys()]).length, removed: byKind('removed', [...findings.keys()]).length, extra: byKind('extra', [...findings.keys()]).length };

  if (freshMissing.length || freshRemoved.length || freshExtra.length) {
    const part = (title, list) => (list.length ? `${title} (${list.length}): ${list.slice(0, 40).join('; ')}${list.length > 40 ? `; and ${list.length - 40} more` : ''}. ` : '');
    log(
      'WARNING',
      `Lacus timetable check, ${dates.join(' and ')}: ` +
        part('BOATS MISSING IN LACUS', freshMissing) +
        part('Boats our own rules remove (check each rule still matches the operator)', freshRemoved) +
        part('Boats Lacus shows that the official timetable does not have', freshExtra) +
        `Open in all: ${open.missing} missing, ${open.removed} removed by our rules, ${open.extra} extra (gs://lacus-data/${STATE}).` +
        coverage,
      { lacusAlert: 'timetable-check', missing: freshMissing, removed: freshRemoved, extra: freshExtra },
    );
  } else if (incompleteDays >= 3) {
    log('WARNING', `Lacus timetable check: not fully checked ${incompleteDays} days running (${apiCalls} API calls, ${apiFailures} failed).${coverage}`, {
      lacusAlert: 'timetable-check',
    });
  } else {
    log('INFO', `Timetable check, ${dates.join(' and ')}: nothing new. Open: ${open.missing} missing, ${open.removed} removed by our rules, ${open.extra} extra. ${piersChecked} piers, API calls ${apiCalls} in ${Math.round((Date.now() - startedAt) / 60_000)} min, failed ${apiFailures}.${coverage}`);
  }

  if (!process.env.CHECK_DATA && !LAKE_IDS) await writeObject(STATE, {
    checkedAt: new Date().toISOString(),
    day: today,
    dates,
    apiCalls,
    apiFailures,
    incompleteDays,
    unchecked,
    stopReason,
    minutes: Math.round((Date.now() - startedAt) / 60_000),
    open: Object.fromEntries([...findings.entries()].sort()),
    seen,
  });
  if (DRY) console.log(JSON.stringify({ dryRun: true, dates, piers: piersChecked, apiCalls, apiFailures, minutes: Math.round((Date.now() - startedAt) / 60_000), unchecked, stopReason, open, fresh: fresh.map((key) => findings.get(key)) }, null, 1));
}

main().catch((error) => {
  // Logged for the failure alert, but the publish before it succeeded: exit 0 so the job isn't retried.
  log('ERROR', `Lacus timetable check failed: ${error.message}`, { lacusAlert: 'job-failed' });
});
