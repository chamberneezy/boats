// Timetable check (owner, 2026-12-25, after riders were missing boats for days: Lake Zurich's small
// lake cruises, cut by low-water rules that outlived the timetable year, and CGN's 12:30 Ouchy -
// Montreux, a through boat the build split in two). Run by deploy/jobs/publish.sh after a publish,
// once a Swiss day (the first publish, 06:00). Before every publish, gate-timetable.mjs holds back a
// lake's new build that is worse than the live one; this check looks at everything, every day.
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
// API manners (timetableCompare.mjs): one call at a time about a second apart, a pause on 429/5xx,
// a stop after 5 refusals in a row, at most MAX_CALLS calls and MAX_MINUTES minutes; whatever that
// leaves unchecked is named in the report.
//
// node deploy/jobs/check-timetable.mjs [--dry-run] [--force] [--days=2] [--lakes=lake-geneva,lake-zurich]
// CHECK_DATA=<folder of npm run build:data output> checks local packages before they are published.
import { readdirSync, readFileSync } from 'node:fs';
import { createSearchIndex } from '../../src/timetable/search.ts';
import { popularRoutes } from '../../src/places.ts';
import { DRY, log, readObject, writeObject } from './lib.mjs';
import {
  DAY_MS,
  boardDifferences,
  connectionsPath,
  createApi,
  fetchJson,
  officialDepartures,
  officialDirect,
  ourDepartures,
  routeDifferences,
  searchTrips,
  stationboardPath,
  swissDate,
} from './timetableCompare.mjs';

const BUCKET_URL = 'https://storage.googleapis.com/lacus-data/';
const DATA = process.env.CHECK_DATA ? `${process.env.CHECK_DATA.replace(/\/$/, '')}/` : BUCKET_URL;
const LAKE_IDS = process.argv.find((arg) => arg.startsWith('--lakes='))?.slice(8).split(',');
const STATE = 'ops/timetable-check-state.json';
const FORCE = process.argv.includes('--force');
const DAYS = Number(process.argv.find((arg) => arg.startsWith('--days='))?.slice(7) ?? 2);
const QUIET_DAYS = 14; // a finding is reported again after this many days without it
const MAX_CALLS = Number(process.env.CHECK_MAX_CALLS ?? 1000); // a day; about 740 are needed (the variable is for testing)
const MAX_MINUTES = 15; // the publish job may run 30 minutes: the publish takes about 6, the holds before it up to 7

const root = new URL('../../', import.meta.url);
const directory = JSON.parse(readFileSync(new URL('src/data/directory.json', root), 'utf8'));
const manualChanges = JSON.parse(readFileSync(new URL('src/data/serviceChanges.json', root), 'utf8')).changes;
const guidesDir = new URL('src/content/lakes/', root);
const routes = popularRoutes(
  readdirSync(guidesDir)
    .filter((file) => file.endsWith('.en.md'))
    .map((file) => ({ lakeId: file.slice(0, -'.en.md'.length), markdown: readFileSync(new URL(file, guidesDir), 'utf8') })),
);

async function main() {
  const today = swissDate(Date.now());
  const state = (await readObject(STATE)) ?? { seen: {} };
  if (state.day === today && !FORCE) {
    log('INFO', `Timetable check: already ran today (${today})`);
    return;
  }
  const api = createApi({ maxCalls: MAX_CALLS, maxMinutes: MAX_MINUTES });
  const dates = Array.from({ length: DAYS }, (_, i) => swissDate(Date.now() + i * DAY_MS));
  const auto = (await fetchJson(`${BUCKET_URL}ops/auto-changes.json`).catch(() => null)) ?? { changes: [] };
  const changes = [...manualChanges, ...(auto.changes ?? [])];

  const findings = new Map(); // key (no date) -> text
  const record = (list) => list.forEach(({ kind, key, text }) => findings.set(`${kind}|${key}`, text));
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
      const board = await api.get(stationboardPath(pier, date));
      if (!board) {
        unchecked.push(`${name(pier)} ${date}`);
        continue;
      }
      record(
        boardDifferences({
          official: officialDepartures(board, date),
          ours: ourDepartures(inDate.map(({ index }) => index), pier, date),
          changes,
          lakeIds: inDate.map(({ lake }) => lake.id),
          lakeNames: inDate.map(({ lake }) => lake.name).join(' / '),
          pierName: name(pier),
          stopName: name,
          pier,
          date,
        }),
      );
    }
  }

  // 2. Each popular trip, today: what the search offers riders against the official direct boats.
  const date = dates[0];
  for (const { lake, pkg, index } of lakes) {
    if (date < pkg.validFrom || date > pkg.validUntil) continue;
    for (const route of routes.filter((r) => r.lakeId === lake.id)) {
      const answer = await api.get(connectionsPath(route.from, route.to, date));
      if (!answer) {
        unchecked.push(`${name(route.from)} - ${name(route.to)} ${date}`);
        continue;
      }
      record(
        routeDifferences({
          direct: officialDirect(answer, route.from, route.to, date),
          ours: searchTrips(index, route.from, route.to, date),
          changes,
          lakeId: lake.id,
          lakeName: lake.name,
          fromName: name(route.from),
          toName: name(route.to),
          from: route.from,
          to: route.to,
          date,
        }),
      );
    }
  }
  const { calls: apiCalls, failures: apiFailures, stopReason, startedAt } = api;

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
