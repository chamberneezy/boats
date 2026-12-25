// Comparing Lacus's timetable packages with the official timetable (transport.opendata.ch), shared by
// the daily check (check-timetable.mjs) and the hold before a publish (gate-timetable.mjs).
//
// The API is shared by thousands of applications and has no fixed quota, but throttles clients that
// repeat questions (its docs, read 2026-12-25). So a client here asks one question at a time, a
// little apart, pauses on 429/5xx, stops after 5 refusals in a row, and keeps to a call and time
// budget; a call it doesn't make returns null and the caller names what it left unchecked.
import { readFileSync } from 'node:fs';
import { findDepartures, findItineraries } from '../../src/timetable/search.ts';
import { USER_AGENT } from './lib.mjs';

export const API = process.env.LACUS_API_BASE ?? 'https://transport.opendata.ch/v1';
export const DAY_MS = 86_400_000;
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const hm = (sec) => `${String(Math.floor(sec / 3600)).padStart(2, '0')}:${String(Math.floor((sec % 3600) / 60)).padStart(2, '0')}`;
export const swissDate = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich' }).format(new Date(ms));
const isoWeekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay() || 7;

// A trip from Switzerland's feed; the German boats ("de:") and the Konstanz ferry ("ferry:") come
// from other sources the API doesn't have, so they are never "extra".
export const swissTrip = (tripId) => !tripId.startsWith('de:') && !tripId.startsWith('ferry:');

export async function fetchJson(url) {
  if (!/^https?:/.test(url)) return JSON.parse(readFileSync(url, 'utf8'));
  const response = await fetch(url, { cache: 'no-store' });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

/** A polite API client: `get(path)` answers the JSON or null (budget spent, refused, failed). */
export function createApi({ spacingMs = 800, maxCalls = 1000, maxMinutes = 20, maxRefusalsInARow = 5, backoffMs = 30_000, timeoutMs = 30_000 } = {}) {
  const startedAt = Date.now();
  const api = { calls: 0, failures: 0, stopReason: null, startedAt };
  let refusalsInARow = 0;
  api.get = async (path) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (!api.stopReason && api.calls >= maxCalls) api.stopReason = `the budget of ${maxCalls} calls was spent`;
      if (!api.stopReason && Date.now() - startedAt > maxMinutes * 60_000) api.stopReason = `the ${maxMinutes}-minute limit was reached`;
      if (!api.stopReason && refusalsInARow >= maxRefusalsInARow) api.stopReason = `the API refused ${maxRefusalsInARow} calls in a row (busy or throttling)`;
      if (api.stopReason) return null;
      await sleep(attempt ? backoffMs * attempt : spacingMs);
      api.calls++;
      try {
        const response = await fetch(`${API}${path}`, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(timeoutMs) });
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
    api.failures++;
    return null;
  };
  api.refused = () => refusalsInARow >= maxRefusalsInARow;
  api.minutes = () => Math.round((Date.now() - startedAt) / 60_000);
  return api;
}

/** Our own rules that change `line` on one of `lakes` that day: what explains a boat we don't show. */
export function rulesFor(changes, lakes, line, date) {
  return changes.filter(
    (c) => lakes.includes(c.lake) && c.line === line && date >= c.from && (c.until === null || date <= c.until) && (!c.weekdays || c.weekdays.includes(isoWeekday(date))),
  );
}
export const ruleName = (c) => (c.auto ? `automatic change ${c.auto}` : `serviceChanges.json ${c.line} from ${c.from}${c.until ? ` until ${c.until}` : ''}`);

export const stationboardPath = (pier, date) => `/stationboard?id=${pier}&transportations[]=ship&datetime=${date}%2000:00&limit=300`;
export const connectionsPath = (from, to, date) => `/connections?from=${from}&to=${to}&date=${date}&time=00:00&limit=16&transportations[]=ship`;

/** The official departures of a stationboard answer that day: "HH:MM line" -> { line, to }. */
export function officialDepartures(board, date) {
  const official = new Map();
  for (const entry of board?.stationboard ?? []) {
    const departure = entry.stop?.departure;
    if (departure?.startsWith(date)) official.set(`${departure.slice(11, 16)} ${entry.number}`, { line: entry.number, to: entry.to });
  }
  return official;
}

/** Our departures from `pier` that day in any of `indexes`: "HH:MM line" -> Departure. */
export function ourDepartures(indexes, pier, date) {
  const ours = new Map();
  for (const index of indexes) {
    for (const d of findDepartures(index, { from: pier, date, afterSec: 0, limit: 1000 })) {
      if (d.departureSec < 86_400) ours.set(`${hm(d.departureSec)} ${d.line}`, d);
    }
  }
  return ours;
}

/** What the search offers riders from `from` to `to` that day, as "HH:MM>HH:MM" (the platforms all port it). */
export function searchTrips(index, from, to, date) {
  return new Set(
    findItineraries(index, { from, to, date, afterSec: 0, limit: 200 })
      .filter((it) => it.departureSec < 86_400)
      .map((it) => `${hm(it.departureSec)}>${hm(it.arrivalSec)}`),
  );
}

/** The official direct boats of a connections answer that day: "HH:MM>HH:MM" -> line. */
export function officialDirect(answer, from, to, date) {
  const direct = new Map();
  for (const c of answer?.connections ?? []) {
    const journeys = c.sections.filter((s) => s.journey);
    if (journeys.length !== 1 || c.sections.length !== 1 || !c.from.departure?.startsWith(date)) continue;
    if (c.from.station?.id !== from || c.to.station?.id !== to) continue;
    direct.set(`${c.from.departure.slice(11, 16)}>${c.to.arrival.slice(11, 16)}`, journeys[0].journey.number);
  }
  return direct;
}

/**
 * Differences at one pier on one day: [{ kind: 'missing' | 'removed' | 'extra', key, text }].
 * `missing` = official, not ours, no rule of ours explains it; `removed` = the same, explained by a
 * rule (named); `extra` = a Swiss boat of ours the official timetable doesn't have.
 */
export function boardDifferences({ official, ours, changes, lakeIds, lakeNames, pierName, stopName, pier, date }) {
  const found = [];
  for (const [key, { line, to }] of official) {
    if (ours.has(key)) continue;
    const rules = rulesFor(changes, lakeIds, line, date);
    const where = `${lakeNames}, ${pierName}: the ${key.slice(0, 5)} boat (line ${line}, to ${to})`;
    if (rules.length) found.push({ kind: 'removed', key: `${pier}|${key}`, text: `${where} is removed by our rule (${rules.map(ruleName).join('; ')})` });
    else found.push({ kind: 'missing', key: `${pier}|${key}`, text: `${where} is in the official timetable but not in Lacus (${date})` });
  }
  for (const [key, d] of ours) {
    if (official.has(key) || !swissTrip(d.tripId)) continue;
    found.push({
      kind: 'extra',
      key: `${pier}|${key}`,
      text: `${lakeNames}, ${pierName}: Lacus shows a ${key.slice(0, 5)} boat (line ${d.line}, to ${stopName(d.destinationStopId)}) the official timetable doesn't have (${date})`,
    });
  }
  return found;
}

/** Official direct boats on a route that day that our search doesn't offer (same kinds as above). */
export function routeDifferences({ direct, ours, changes, lakeId, lakeName, fromName, toName, from, to, date }) {
  const found = [];
  for (const [key, line] of direct) {
    if (ours.has(key)) continue;
    const rules = rulesFor(changes, [lakeId], line, date);
    const where = `${lakeName}, ${fromName} to ${toName}: the direct boat ${key.replace('>', ' - ')} (line ${line})`;
    if (rules.length) found.push({ kind: 'removed', key: `${from}>${to}|${key}`, text: `${where} is removed by our rule (${rules.map(ruleName).join('; ')})` });
    else found.push({ kind: 'missing', key: `${from}>${to}|${key}`, text: `${where} is in the official timetable but not in Lacus (${date})` });
  }
  return found;
}
