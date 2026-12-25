// Timetable check (owner, 2026-12-25, after riders were missing boats for days: Lake Zurich's small
// lake cruises, cut by low-water rules that outlived the timetable year, and CGN's 12:30 Ouchy -
// Montreux, a through boat the build split in two). Run by deploy/jobs/publish.sh after a publish,
// once a Swiss day (the first publish, 06:00).
//
// It compares what Lacus publishes with the official timetable (transport.opendata.ch, the public
// API riders' searches never call), for today and tomorrow:
//   - every popular pier's departures (the stationboard): boats the official timetable has and
//     Lacus doesn't, and Swiss boats Lacus shows that it doesn't have;
//   - every popular trip of the guides, both ways (206 pairs): direct boats the official timetable
//     offers and Lacus's search (the one every platform ports) doesn't.
// A missing boat that one of our own rules removes (src/data/serviceChanges.json, or an automatic
// change) is reported apart, naming the rule, so a rule that no longer matches the operator shows.
// New findings are logged as one WARNING with `lacusAlert: "timetable-check"`, which the Cloud
// Monitoring alert "Lacus: something to review" emails; each is reported once and again only after
// 14 days without it (ops/timetable-check-state.json keeps them, and every open one).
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
const SPACING_MS = 700; // between API calls; the API rate-limits (429)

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

let apiCalls = 0;
let apiFailures = 0;
async function api(path) {
  for (let attempt = 0; attempt < 3; attempt++) {
    await sleep(attempt ? 20_000 * attempt : SPACING_MS);
    apiCalls++;
    try {
      const response = await fetch(`${API}${path}`, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(30_000) });
      if (response.status === 429 || response.status >= 500) continue;
      if (!response.ok) break;
      return await response.json();
    } catch {}
  }
  apiFailures++;
  return null;
}

/** Our own rules that change `line` on `lake` that day: what explains a boat we don't show. */
function rulesFor(changes, lake, line, date) {
  return changes.filter(
    (c) => c.lake === lake && c.line === line && date >= c.from && (c.until === null || date <= c.until) && (!c.weekdays || c.weekdays.includes(isoWeekday(date))),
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

  for (const lake of directory.lakes.filter((l) => !LAKE_IDS || LAKE_IDS.includes(l.id))) {
    const manifest = await fetchJson(`${DATA}${lake.id}/manifest.json`);
    const pkg = await fetchJson(`${DATA}${lake.id}/${manifest.timetable.path}`);
    const index = createSearchIndex(pkg);
    const name = (id) => pkg.stops.find((s) => s.id === id)?.shortName ?? id;
    const piers = [...new Set(lake.popularPiers)].filter((id) => pkg.stops.some((s) => s.id === id));

    for (const date of dates.filter((d) => d >= pkg.validFrom && d <= pkg.validUntil)) {
      // 1. Each popular pier's departures.
      for (const pier of piers) {
        const board = await api(`/stationboard?id=${pier}&transportations[]=ship&datetime=${date}%2000:00&limit=300`);
        if (!board) continue;
        const official = new Map(); // "HH:MM line" -> { line, to }
        for (const entry of board.stationboard ?? []) {
          const departure = entry.stop?.departure;
          if (!departure?.startsWith(date)) continue;
          official.set(`${departure.slice(11, 16)} ${entry.number}`, { line: entry.number, to: entry.to });
        }
        const ours = new Map();
        for (const d of findDepartures(index, { from: pier, date, afterSec: 0, limit: 1000 })) {
          if (d.departureSec >= 86_400) continue;
          ours.set(`${hm(d.departureSec)} ${d.line}`, d);
        }
        for (const [key, { line, to }] of official) {
          if (ours.has(key)) continue;
          const rules = rulesFor(changes, lake.id, line, date);
          const where = `${lake.name}, ${name(pier)}: the ${key.slice(0, 5)} boat (line ${line}, to ${to})`;
          if (rules.length) add('removed', `${lake.id}|${pier}|${key}`, `${where} is removed by our rule (${rules.map(ruleName).join('; ')})`);
          else add('missing', `${lake.id}|${pier}|${key}`, `${where} is in the official timetable but not in Lacus (${date})`);
        }
        for (const [key, d] of ours) {
          if (official.has(key) || !swissTrip(d.tripId)) continue;
          add('extra', `${lake.id}|${pier}|${key}`, `${lake.name}, ${name(pier)}: Lacus shows a ${key.slice(0, 5)} boat (line ${d.line}, to ${name(d.destinationStopId)}) the official timetable doesn't have (${date})`);
        }
      }
      // 2. Each popular trip: direct boats the official timetable offers.
      for (const route of routes.filter((r) => r.lakeId === lake.id)) {
        const answer = await api(`/connections?from=${route.from}&to=${route.to}&date=${date}&time=00:00&limit=16&transportations[]=ship`);
        if (!answer) continue;
        const ours = searchTrips(index, route.from, route.to, date);
        for (const c of answer.connections ?? []) {
          const journeys = c.sections.filter((s) => s.journey);
          if (journeys.length !== 1 || c.sections.length !== 1 || !c.from.departure?.startsWith(date)) continue;
          if (c.from.station?.id !== route.from || c.to.station?.id !== route.to) continue;
          const key = `${c.from.departure.slice(11, 16)}>${c.to.arrival.slice(11, 16)}`;
          if (ours.has(key)) continue;
          const line = journeys[0].journey.number;
          const rules = rulesFor(changes, lake.id, line, date);
          const where = `${lake.name}, ${name(route.from)} to ${name(route.to)}: the direct boat ${key.replace('>', ' - ')} (line ${line})`;
          if (rules.length) add('removed', `${lake.id}|${route.from}>${route.to}|${key}`, `${where} is removed by our rule (${rules.map(ruleName).join('; ')})`);
          else add('missing', `${lake.id}|${route.from}>${route.to}|${key}`, `${where} is in the official timetable but not in Lacus (${date})`);
        }
      }
    }
  }

  // Report what is new: not seen in the last QUIET_DAYS days.
  const seen = state.seen ?? {};
  const cutoff = swissDate(Date.now() - QUIET_DAYS * DAY_MS);
  const fresh = [...findings.keys()].filter((key) => !seen[key] || seen[key] < cutoff);
  for (const key of findings.keys()) seen[key] = today;
  for (const key of Object.keys(seen)) if (seen[key] < cutoff) delete seen[key];

  const unreachableDays = apiFailures > 0 && apiFailures * 3 > apiCalls ? (state.unreachableDays ?? 0) + 1 : 0;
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
        `Open in all: ${open.missing} missing, ${open.removed} removed by our rules, ${open.extra} extra (gs://lacus-data/${STATE}).`,
      { lacusAlert: 'timetable-check', missing: freshMissing, removed: freshRemoved, extra: freshExtra },
    );
  } else if (unreachableDays >= 3) {
    log('WARNING', `Lacus timetable check: the official API refused or failed ${apiFailures} of ${apiCalls} calls, ${unreachableDays} days running; the timetable could not be fully checked.`, {
      lacusAlert: 'timetable-check',
    });
  } else {
    log('INFO', `Timetable check, ${dates.join(' and ')}: nothing new. Open: ${open.missing} missing, ${open.removed} removed by our rules, ${open.extra} extra. API calls ${apiCalls}, failed ${apiFailures}.`);
  }

  if (!process.env.CHECK_DATA && !LAKE_IDS) await writeObject(STATE, {
    checkedAt: new Date().toISOString(),
    day: today,
    dates,
    apiCalls,
    apiFailures,
    unreachableDays,
    open: Object.fromEntries([...findings.entries()].sort()),
    seen,
  });
  if (DRY) console.log(JSON.stringify({ dryRun: true, dates, apiCalls, apiFailures, open, fresh: fresh.map((key) => findings.get(key)) }, null, 1));
}

main().catch((error) => {
  // Logged for the failure alert, but the publish before it succeeded: exit 0 so the job isn't retried.
  log('ERROR', `Lacus timetable check failed: ${error.message}`, { lacusAlert: 'job-failed' });
});
