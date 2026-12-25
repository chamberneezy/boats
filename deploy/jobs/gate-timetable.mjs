// The hold before a publish (owner, 2026-12-25: "a new Lacus timetable that differs from the
// official one is held back instead of shown to riders"). deploy/publish.sh runs it for each lake
// after `npm run build:data`, before uploading; exit code 3 = hold: the lake is not published and
// riders keep the live version.
//
// Only what the new build changes is asked about: for the next 30 days it finds the days, piers and
// popular trips where the new build's departures or the search's answers differ from the live
// package's, and compares those (first days first, popular trips and piers before the rest) with
// the official timetable. The build is held when it is worse than the live one there: an official
// boat it lacks, or a Swiss boat it shows that the official timetable doesn't have, that the live
// one got right and that none of our own rules explains (a rule in serviceChanges.json or an
// automatic change is meant to remove boats; the daily check lists those). A lake with nothing live
// yet is held on any such difference.
//
// It never holds for its own sake: a crash, an unreachable API or a spent budget publishes as before
// (logged); unchanged data (most publishes) makes no API call at all. Held builds are logged as a
// WARNING with `lacusAlert: "timetable-held"`, which "Lacus: something to review" emails (on GitHub
// through the Cloud Logging log named by LACUS_LOG_NAME).
//
// node deploy/jobs/gate-timetable.mjs --lake lake-geneva --out <build:data --out folder>
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { createSearchIndex } from '../../src/timetable/search.ts';
import { popularRoutes } from '../../src/places.ts';
import { flushLogs, log } from './lib.mjs';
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

const HOLD = 3;
const WINDOW_DAYS = 30; // how far ahead the official API is asked (it answers about a month ahead)
const MAX_DATES = 2; // the first days on which the new build differs
const MAX_CALLS = Number(process.env.GATE_MAX_CALLS ?? 40); // per lake and publish; usually 0
const BUCKET_URL = 'https://storage.googleapis.com/lacus-data/';

const { values } = parseArgs({ options: { lake: { type: 'string' }, out: { type: 'string' } } });
const lakeId = values.lake;
const root = new URL('../../', import.meta.url);
const directory = JSON.parse(readFileSync(new URL('src/data/directory.json', root), 'utf8'));
const manualChanges = JSON.parse(readFileSync(new URL('src/data/serviceChanges.json', root), 'utf8')).changes;
const guidesDir = new URL('src/content/lakes/', root);

const same = (a, b) => a.size === b.size && [...a.keys()].every((key) => b.has(key));
const covers = (pkg, date) => Boolean(pkg) && date >= pkg.validFrom && date <= pkg.validUntil;

async function main() {
  if (!lakeId || !values.out) throw new Error('usage: --lake <lake-id> --out <folder>');
  const lake = directory.lakes.find((l) => l.id === lakeId);
  const newManifest = await fetchJson(`${values.out.replace(/\/$/, '')}/${lakeId}/manifest.json`);
  const liveManifest = await fetchJson(`${BUCKET_URL}${lakeId}/manifest.json`);
  if (liveManifest?.timetable.sha256 === newManifest.timetable.sha256) {
    log('INFO', `Timetable hold, ${lakeId}: same timetable as live, nothing to check`);
    return 0;
  }
  const fresh = await fetchJson(`${values.out.replace(/\/$/, '')}/${lakeId}/${newManifest.timetable.path}`);
  const live = liveManifest ? await fetchJson(`${BUCKET_URL}${lakeId}/${liveManifest.timetable.path}`) : null;
  const freshIndex = createSearchIndex(fresh);
  const liveIndex = live ? createSearchIndex(live) : null;
  const auto = (await fetchJson(process.env.AUTO_CHANGES_URL || `${BUCKET_URL}ops/auto-changes.json`).catch(() => null)) ?? { changes: [] };
  const changes = [...manualChanges, ...(auto.changes ?? [])];
  const names = new Map([...(live?.stops ?? []), ...fresh.stops].map((s) => [s.id, s.shortName]));
  const name = (id) => names.get(id) ?? id;

  // Piers riders can pick here, popular ones first; the lake's popular trips.
  const listed = new Set((directory.pierLists[lake?.piers] ?? []).map((p) => p.id));
  const inPackages = new Set([...fresh.stops, ...(live?.stops ?? [])].map((s) => s.id));
  const popular = (lake?.popularPiers ?? []).filter((id) => inPackages.has(id));
  const piers = [...new Set([...popular, ...[...listed].filter((id) => inPackages.has(id))])];
  const routes = popularRoutes(
    readdirSync(guidesDir)
      .filter((file) => file === `${lakeId}.en.md`)
      .map((file) => ({ lakeId, markdown: readFileSync(new URL(file, guidesDir), 'utf8') })),
  );

  // Where the new build differs from the live one, day by day.
  const today = Date.now();
  const toCheck = []; // { date, route?, pier? }
  const differingDates = [];
  for (let i = 0; i < WINDOW_DAYS && differingDates.length < MAX_DATES; i++) {
    const date = swissDate(today + i * DAY_MS);
    if (!covers(fresh, date)) continue;
    const before = toCheck.length;
    for (const route of routes) {
      const after = searchTrips(freshIndex, route.from, route.to, date);
      if (!covers(live, date) || !same(after, searchTrips(liveIndex, route.from, route.to, date))) toCheck.push({ date, route });
    }
    for (const pier of piers) {
      const after = ourDepartures([freshIndex], pier, date);
      if (!covers(live, date) || !same(after, ourDepartures([liveIndex], pier, date))) toCheck.push({ date, pier });
    }
    if (toCheck.length > before) differingDates.push(date);
  }
  if (!toCheck.length) {
    log('INFO', `Timetable hold, ${lakeId}: the new build changes nothing riders see in the next ${WINDOW_DAYS} days; published`);
    return 0;
  }

  // The first lake of a publish that finds the official API down tells the others (one file in the
  // build folder), so an outage costs one lake's retries, not every lake's.
  const apiDown = `${values.out.replace(/\/$/, '')}/.official-api-down`;
  if (existsSync(apiDown)) {
    log('INFO', `Timetable hold, ${lakeId}: the new build differs from live on ${differingDates.join(', ')}, but the official API was down earlier in this publish; published unchecked (the daily check looks again)`);
    return 0;
  }

  // Ask the official timetable about those, and keep what the new build gets wrong and live didn't.
  const api = createApi({ spacingMs: 600, maxCalls: MAX_CALLS, maxMinutes: 3, backoffMs: 5_000, timeoutMs: 15_000 });
  const worse = [];
  const unchecked = [];
  let checked = 0;
  for (const item of toCheck) {
    const { date } = item;
    const liveCovers = covers(live, date);
    if (item.route) {
      const { from, to } = item.route;
      const answer = await api.get(connectionsPath(from, to, date));
      if (!answer) {
        unchecked.push(`${name(from)} - ${name(to)} ${date}`);
        continue;
      }
      checked++;
      const direct = officialDirect(answer, from, to, date);
      const args = { direct, changes, lakeId, lakeName: lake?.name ?? lakeId, fromName: name(from), toName: name(to), from, to, date };
      const before = new Set(liveCovers ? routeDifferences({ ...args, ours: searchTrips(liveIndex, from, to, date) }).map((d) => d.key) : []);
      worse.push(...routeDifferences({ ...args, ours: searchTrips(freshIndex, from, to, date) }).filter((d) => d.kind !== 'removed' && !before.has(d.key)));
    } else {
      const { pier } = item;
      const board = await api.get(stationboardPath(pier, date));
      if (!board) {
        unchecked.push(`${name(pier)} ${date}`);
        continue;
      }
      checked++;
      const official = officialDepartures(board, date);
      const args = { official, changes, lakeIds: [lakeId], lakeNames: lake?.name ?? lakeId, pierName: name(pier), stopName: name, pier, date };
      const before = new Set(liveCovers ? boardDifferences({ ...args, ours: ourDepartures([liveIndex], pier, date) }).map((d) => d.key) : []);
      worse.push(...boardDifferences({ ...args, ours: ourDepartures([freshIndex], pier, date) }).filter((d) => d.kind !== 'removed' && !before.has(d.key)));
    }
  }
  const notChecked = unchecked.length
    ? ` Not checked (${unchecked.length}${api.stopReason ? `, ${api.stopReason}` : ', the API failed for these'}): ${unchecked.slice(0, 10).join('; ')}${unchecked.length > 10 ? `; and ${unchecked.length - 10} more` : ''}.`
    : '';

  if (worse.length) {
    const list = worse.map((d) => d.text);
    log(
      'WARNING',
      `Lacus: the new ${lake?.name ?? lakeId} timetable was HELD BACK, riders keep the live one${live ? '' : ' (none yet)'}. ` +
        `Compared with the official timetable it would get ${worse.length} thing(s) wrong that the live one gets right: ` +
        `${list.slice(0, 30).join('; ')}${list.length > 30 ? `; and ${list.length - 30} more` : ''}. ` +
        `Find the cause (a code or rule change, or the official data), fix it and push; the next publish checks again.${notChecked}`,
      { lacusAlert: 'timetable-held', lake: lakeId, worse: list },
    );
    return HOLD;
  }
  if (api.refused()) writeFileSync(apiDown, new Date().toISOString());
  log(
    'INFO',
    checked
      ? `Timetable hold, ${lakeId}: the new build differs from live on ${differingDates.join(', ')}; ${checked} of ${toCheck.length} differences checked against the official timetable, none worse; published.${notChecked}`
      : `Timetable hold, ${lakeId}: the new build differs from live on ${differingDates.join(', ')}, but none of it could be checked; published unchecked (the daily check looks again).${notChecked}`,
  );
  return 0;
}

main()
  .then(async (code) => {
    await flushLogs();
    process.exit(code);
  })
  .catch(async (error) => {
    // Never hold a publish because the hold itself broke: publish as before, and say so.
    log('ERROR', `Lacus timetable hold failed for ${lakeId} (published without the check): ${error.message}`, { lacusAlert: 'job-failed' });
    await flushLogs();
    process.exit(0);
  });
