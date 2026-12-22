// Changes an operator has announced to its timetable (e.g. ZSG's low-water timetable), kept as data
// in src/data/serviceChanges.json. Riders only ever see trips that run on the day, where they run,
// on every platform: the pipeline applies these changes to each lake's timetable package before
// publishing it (so iOS and Android get them with the package, no app release), and the web also
// filters results that come from the public API or its caches with `isWithdrawnLeg`.
//
// A change covers one line of one lake from `from` to `until` (inclusive; null = until further
// notice), on `weekdays` only when given (1 = Monday ... 7 = Sunday). First `moveStops` sends every
// call at one pier to another (a temporary landing); then, with no `keep`, the whole line is
// withdrawn, and with `keep`, only the listed Kurs run ("*" = any Kurs), each calling only at the
// listed piers. With `after` ("HH:MM", Swiss time) a change touches only the trips that leave their
// first pier later than that on its days (an operator closing a line after its 11:00 boat); the
// earlier trips run as normal. With `sameAs` ("YYYY-MM-DD") the line runs, on the change's days,
// exactly the trips it runs on that reference date (an operator's "weekend timetable over the
// holidays"): only the feed's own trips, never a new one, and nothing at all if the reference date is
// outside the package. `skipStops` takes calls at those piers out of the line's trips (a pier not
// served; a trip left with fewer than two calls is dropped), and `departures` limits a change to the
// named trips (first pier and its "HH:MM" departure). Changes with `auto` were written by the
// disruption check from an official message (deploy/jobs/autoChanges.mjs), not by hand. A pier that exists only because of a change (no GTFS stop) is listed in `stops`.

import data from '../data/serviceChanges.json' with { type: 'json' };
import type { TimetablePackage, TimetableService, TimetableStop, TimetableTrip } from './types.ts';

export interface ServiceChange {
  lake: string;
  line: string;
  from: string;
  until: string | null;
  weekdays?: number[];
  /** "HH:MM": only trips leaving their first pier after this time are changed. */
  after?: string;
  /** "YYYY-MM-DD": on the change's days the line runs the trips it runs on this date. */
  sameAs?: string;
  /** Piers the line's trips no longer call at; a trip left with fewer than two calls is dropped. */
  skipStops?: string[];
  /** Only these trips: first pier and its departure ("HH:MM"). */
  departures?: { pier: string; time: string }[];
  /** The official message (SIRI-SX situation id) an automatic change was made from. */
  auto?: string;
  note: string;
  moveStops?: Record<string, string>;
  keep?: Record<string, string[]>;
}

export interface ChangeStop {
  lake: string;
  id: string;
  name: string;
  shortName: string;
  lat: number;
  lon: number;
  note: string;
}

export interface ServiceChanges {
  stops: ChangeStop[];
  changes: ServiceChange[];
}

// Cast: TypeScript widens the JSON so each change lists the others' Kurs as optional keys.
export const SERVICE_CHANGES = data as unknown as ServiceChanges;

const DAY_MS = 86_400_000;
const dateMs = (date: string) => Date.parse(`${date}T00:00:00Z`);
const isoWeekday = (ms: number) => new Date(ms).getUTCDay() || 7;

function covers(change: ServiceChange, date: string, ms: number): boolean {
  return date >= change.from && (change.until === null || date <= change.until) && (!change.weekdays || change.weekdays.includes(isoWeekday(ms)));
}

/** Seconds after midnight of `after`, or -1 when the change has none (every trip). */
function afterSec(change: ServiceChange): number {
  if (!change.after) return -1;
  const [h, m] = change.after.split(':').map(Number);
  return h * 3600 + m * 60;
}

const hhmm = (sec: number) => `${String(Math.floor(sec / 3600) % 24).padStart(2, '0')}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}`;

/**
 * Whether a trip (or, for answers from the public API, a leg) leaving `pierId` at `departureSec` is
 * one the change touches. Unknown values (null) count as touched for `after`, never for `departures`.
 */
function touches(change: ServiceChange, pierId: string | null, departureSec: number | null): boolean {
  const after = afterSec(change);
  if (after >= 0 && departureSec !== null && departureSec <= after) return false;
  if (change.departures) {
    if (departureSec === null || pierId === null) return false;
    return change.departures.some((d) => d.pier === pierId && d.time === hhmm(departureSec));
  }
  return true;
}

function keptPiers(change: ServiceChange, kurs: string | null): string[] | undefined {
  if (!change.keep) return undefined;
  return (kurs !== null ? change.keep[kurs] : undefined) ?? change.keep['*'];
}

/**
 * Whether a boat leg from `fromPierId` to `toPierId` on `date` (Swiss "YYYY-MM-DD") is withdrawn.
 * `lakeId` is the lake whose piers the leg is on, so line numbers of other operators never match.
 * A leg to a pier a change moved away from is withdrawn too: it is not where the boat goes.
 * `departureSec` is the leg's departure (seconds after the day's midnight), for changes with `after`;
 * the public API gives no trip's first departure, so the leg's own is used (null: treated as after).
 */
export function isWithdrawnLeg(
  lakeId: string | null,
  line: string,
  kurs: string | null,
  fromPierId: string,
  toPierId: string,
  date: string,
  departureSec: number | null,
  { changes }: ServiceChanges = SERVICE_CHANGES,
): boolean {
  const ms = dateMs(date);
  const change = changes.find(
    (c) => !c.sameAs && (lakeId === null || c.lake === lakeId) && c.line === line && covers(c, date, ms) && touches(c, fromPierId, departureSec),
  );
  if (!change) return false;
  const piers = keptPiers(change, kurs);
  const skip = change.skipStops ?? [];
  if (skip.includes(fromPierId) || skip.includes(toPierId)) return true;
  if (!piers) return skip.length === 0;
  return !piers.includes(fromPierId) || !piers.includes(toPierId);
}

/**
 * The package with every change for its lake applied. A trip is split by day: on the days a change
 * covers it is dropped, or moved and cut down to the piers it still calls at; on its other days it
 * is unchanged. Deterministic, so the same feed and changes always give the same file.
 */
export function applyServiceChanges(pkg: TimetablePackage, { stops: changeStops, changes }: ServiceChanges = SERVICE_CHANGES): TimetablePackage {
  const forLake = changes.filter((c) => c.lake === pkg.lakeId);
  if (forLake.length === 0) return pkg;

  // Piers the changes move boats to, added once to the package's stops.
  const stops: TimetableStop[] = [...pkg.stops];
  const stopIndex = new Map(stops.map((s, i) => [s.id, i]));
  for (const id of new Set(forLake.flatMap((c) => Object.values(c.moveStops ?? {})))) {
    if (stopIndex.has(id)) continue;
    const stop = changeStops.find((s) => s.lake === pkg.lakeId && s.id === id);
    if (!stop) throw new Error(`serviceChanges.json moves boats to ${id}, which is neither in the ${pkg.lakeId} package nor in its stops`);
    stopIndex.set(id, stops.push({ id, name: stop.name, shortName: stop.shortName, lat: stop.lat, lon: stop.lon, hasMultiplePiers: false }) - 1);
  }

  const byteCount = fromBase64(pkg.services[0]?.days ?? '').length;
  const validFromMs = dateMs(pkg.validFrom);
  const services: TimetableService[] = [...pkg.services];
  const serviceByDays = new Map(services.map((s, i) => [s.days, i]));
  const serviceFor = (bytes: Uint8Array, id: string): number => {
    const days = toBase64(bytes);
    let index = serviceByDays.get(days);
    if (index === undefined) {
      index = services.push({ id, days }) - 1;
      serviceByDays.set(days, index);
    }
    return index;
  };

  const trips: TimetableTrip[] = [];
  for (const trip of pkg.trips) {
    const swaps = forLake.filter((c) => c.sameAs && c.line === trip.line);
    const lineChanges = forLake.filter((c) => !c.sameAs && c.line === trip.line && touches(c, pkg.stops[trip.stops[0][0]].id, trip.stops[0][2]));
    if (lineChanges.length === 0 && swaps.length === 0) {
      trips.push(trip);
      continue;
    }
    const original = fromBase64(services[trip.service].days);
    // `sameAs` first: on its days the trip runs exactly when it runs on the reference date.
    const days = original.slice();
    for (const swap of swaps) {
      const ref = (dateMs(swap.sameAs!) - validFromMs) / DAY_MS;
      if (!Number.isInteger(ref) || ref < 0 || ref >= byteCount * 8) continue;
      const runsOnRef = (original[ref >> 3] & (1 << (ref & 7))) !== 0;
      for (let i = 0; i < byteCount * 8; i++) {
        const ms = validFromMs + i * DAY_MS;
        if (!covers(swap, new Date(ms).toISOString().slice(0, 10), ms)) continue;
        if (runsOnRef) days[i >> 3] |= 1 << (i & 7);
        else days[i >> 3] &= ~(1 << (i & 7));
      }
    }
    const daysChanged = days.some((b, i) => b !== original[i]);
    // `skipStops`-only changes add up (several piers closed at once, each by its own message); any
    // other change takes a day on its own: the first one that covers it.
    const skipOnly = (c: ServiceChange) => Boolean(c.skipStops?.length) && !c.keep && !c.moveStops;
    const rules = lineChanges.filter((c) => !skipOnly(c));
    // Only piers this trip calls at count, so a trip a closure doesn't touch stays one trip.
    const calls = new Set(trip.stops.map((call) => pkg.stops[call[0]].id));
    const skips = lineChanges.filter(skipOnly).filter((c) => c.skipStops!.some((id) => calls.has(id)));
    // Each running day gets an outcome: "r<index>" (a rule), "s<pier ids>" (piers skipped) or "" (as it was).
    const daysByOutcome = new Map<string, Uint8Array>();
    for (let i = 0; i < byteCount * 8; i++) {
      const bit = 1 << (i & 7);
      if (!(days[i >> 3] & bit)) continue;
      const ms = validFromMs + i * DAY_MS;
      const date = new Date(ms).toISOString().slice(0, 10);
      const rule = rules.findIndex((c) => covers(c, date, ms));
      const skipped = [...new Set(skips.filter((c) => covers(c, date, ms)).flatMap((c) => c.skipStops!.filter((id) => calls.has(id))))].sort();
      const outcome = rule >= 0 ? `r${rule}` : skipped.length ? `s${skipped.join('.')}` : '';
      const bytes = daysByOutcome.get(outcome) ?? new Uint8Array(byteCount);
      bytes[i >> 3] |= bit;
      daysByOutcome.set(outcome, bytes);
    }
    if (!daysByOutcome.has('') || daysByOutcome.size > 1) {
      for (const [outcome, bytes] of [...daysByOutcome].sort(([a], [b]) => a.localeCompare(b))) {
        if (outcome === '') {
          trips.push({ ...trip, service: serviceFor(bytes, services[trip.service].id) });
          continue;
        }
        const change: ServiceChange | null = outcome[0] === 'r' ? rules[Number(outcome.slice(1))] : null;
        const skipIds = change ? (change.skipStops ?? []) : outcome.slice(1).split('.');
        const piers = change ? keptPiers(change, trip.kurs) : undefined;
        const skip = new Set(skipIds.map((id) => stopIndex.get(id)).filter((index) => index !== undefined));
        if (!piers && skipIds.length === 0) continue;
        const moved = trip.stops.map((call): typeof call => {
          const to = change?.moveStops?.[pkg.stops[call[0]].id];
          return to ? [stopIndex.get(to)!, call[1], call[2], null] : call;
        });
        const wanted = piers ? new Set(piers.map((id) => stopIndex.get(id))) : null;
        const kept = moved.filter((call) => (!wanted || wanted.has(call[0])) && !skip.has(call[0]));
        if (kept.length < 2) continue;
        trips.push({
          ...trip,
          id: change ? `${trip.id}~${change.from}${change.weekdays ? `-${change.weekdays.join('')}` : ''}` : `${trip.id}~skip-${skipIds.join('.')}`,
          headsign: stops[kept[kept.length - 1][0]].name,
          service: serviceFor(bytes, `${services[trip.service].id}~changed`),
          stops: kept,
        });
      }
    } else if (daysChanged) {
      if (days.some((b) => b !== 0)) trips.push({ ...trip, service: serviceFor(days, `${services[trip.service].id}~same`) });
    } else {
      trips.push(trip);
    }
  }
  trips.sort((a, b) => a.line.localeCompare(b.line) || a.stops[0][2] - b.stops[0][2] || a.id.localeCompare(b.id));

  return { ...pkg, stops, services, trips };
}

// atob/btoa rather than Buffer: this module is also bundled into the web app.
function fromBase64(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}

function toBase64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}
