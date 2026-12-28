// Turns the official GTFS feed into the data package for one lake (see src/timetable/types.ts).

import { pierLabel } from '../src/piers.ts';
import { TIMETABLE_SCHEMA_VERSION } from '../src/timetable/types.ts';
import type {
  TimetableLine,
  TimetablePackage,
  TimetablePier,
  TimetableService,
  TimetableStop,
  TimetableStopTime,
  TimetableTrip,
} from '../src/timetable/types.ts';
import { readTable } from './gtfs.ts';
import type { Row } from './gtfs.ts';
import type { LakeConfig } from './lakes.ts';

const DAY_MS = 86_400_000;
const WEEKDAY_COLUMNS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const parseGtfsDate = (yyyymmdd: string): number =>
  Date.UTC(Number(yyyymmdd.slice(0, 4)), Number(yyyymmdd.slice(4, 6)) - 1, Number(yyyymmdd.slice(6, 8)));

const toIsoDate = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

// "HH:MM:SS" -> seconds; hours may exceed 23 for trips running past midnight.
function seconds(time: string): number {
  const [h, m, s] = time.split(':').map(Number);
  return h * 3600 + m * 60 + (s || 0);
}

function serviceBitmap(
  calendar: Row,
  exceptions: { added: string[]; removed: string[] },
  validFromMs: number,
  dayCount: number,
): string {
  const bytes = new Uint8Array(Math.ceil(dayCount / 8));
  const index = (ms: number) => Math.round((ms - validFromMs) / DAY_MS);
  const set = (i: number) => {
    if (i >= 0 && i < dayCount) bytes[i >> 3] |= 1 << (i & 7);
  };
  const clear = (i: number) => {
    if (i >= 0 && i < dayCount) bytes[i >> 3] &= ~(1 << (i & 7));
  };
  for (let ms = parseGtfsDate(calendar.start_date); ms <= parseGtfsDate(calendar.end_date); ms += DAY_MS) {
    if (calendar[WEEKDAY_COLUMNS[new Date(ms).getUTCDay()]] === '1') set(index(ms));
  }
  for (const date of exceptions.added) set(index(parseGtfsDate(date)));
  for (const date of exceptions.removed) clear(index(parseGtfsDate(date)));
  return Buffer.from(bytes).toString('base64');
}

export type BuiltTrip = TimetableTrip & { pierIds: string[]; block: string };

/**
 * Riders stay on board where the same boat (the feed's block_id) goes on, at the same minute, from
 * the pier where its trip ends: CGN's 12:30 from Ouchy is trip 232 to St-Gingolph (13:25) and then
 * trip 233 to Montreux, which the official timetable shows as one boat. Such trips become one,
 * keeping the first trip number in `kurs` and the others in `alsoKurs`.
 * Not joined: a boat that waits at the pier (the official timetable joins those too, e.g. ten
 * minutes at Ouchy, but that needs the search's results keyed by departure on every platform
 * first: today one trip leaving a pier twice collapses into one result), and any join that would
 * make a trip leave the same pier twice.
 */
export function joinThroughBoats(list: BuiltTrip[], log: (message: string) => void): BuiltTrip[] {
  const groups = new Map<string, BuiltTrip[]>();
  const result: BuiltTrip[] = [];
  for (const trip of list) {
    if (!trip.block) {
      result.push(trip);
      continue;
    }
    const key = `${trip.block}|${trip.service}|${trip.line}`;
    groups.set(key, [...(groups.get(key) ?? []), trip]);
  }
  let joined = 0;
  for (const group of groups.values()) {
    group.sort((a, b) => a.stops[0][2] - b.stops[0][2]);
    let current = group[0];
    for (const next of group.slice(1)) {
      const last = current.stops[current.stops.length - 1];
      const departsFrom = [...current.pierIds, ...next.pierIds.slice(1, -1)];
      if (
        current.pierIds[current.pierIds.length - 1] === next.pierIds[0] &&
        next.stops[0][2] === last[1] &&
        new Set(departsFrom).size === departsFrom.length
      ) {
        const [, arrival] = last;
        const [, , departure, platform] = next.stops[0];
        current = {
          ...current,
          id: `${current.id}+${next.id}`,
          headsign: next.headsign,
          alsoKurs: [...(current.alsoKurs ?? []), next.kurs, ...(next.alsoKurs ?? [])].filter(Boolean),
          stops: [...current.stops.slice(0, -1), [-1, arrival, departure, platform], ...next.stops.slice(1)],
          pierIds: [...current.pierIds, ...next.pierIds.slice(1)],
        };
        joined++;
      } else {
        result.push(current);
        current = next;
      }
    }
    result.push(current);
  }
  if (joined) log(`${joined} trip(s) joined to the one before: the same boat goes on, riders stay on board`);
  return result;
}

/**
 * The feed sometimes lists one boat twice: the same line, Kurs, piers, times and pier numbers,
 * under two running patterns that overlap (Lake Lucerne 2027, Kurs 47, 55, 56, 63 and 64 between
 * 5 July and 14 August), so riders saw e.g. Luzern - Alpnachstad 09:38 twice. Identical trips
 * whose days overlap become one trip that runs on all of their days (a new running pattern, the
 * union, reused when it already exists); identical trips on separate days stay as they are.
 * The kept trip is the one with the smallest id, so the result doesn't depend on the feed's order.
 */
export function mergeDuplicateTrips(list: BuiltTrip[], services: TimetableService[], log: (message: string) => void): BuiltTrip[] {
  const bytesOf = (service: number) => Buffer.from(services[service].days, 'base64');
  const overlap = (a: Buffer, b: Buffer) => a.some((byte, i) => (byte & (b[i] ?? 0)) !== 0);
  const groups = new Map<string, BuiltTrip[]>();
  for (const trip of list) {
    const key = JSON.stringify([trip.line, trip.kurs, trip.alsoKurs ?? [], trip.pierIds, trip.stops.map(([, arrival, departure, platform]) => [arrival, departure, platform])]);
    groups.set(key, [...(groups.get(key) ?? []), trip]);
  }
  const byDays = new Map(services.map((service, i) => [service.days, i]));
  const result: BuiltTrip[] = [];
  let merged = 0;
  for (const group of groups.values()) {
    if (group.length === 1) {
      result.push(group[0]);
      continue;
    }
    // Trips joined by overlapping days, directly or through another trip of the group.
    const parts: { trips: BuiltTrip[]; days: Buffer }[] = [];
    for (const trip of [...group].sort((a, b) => a.id.localeCompare(b.id))) {
      let days = Buffer.from(bytesOf(trip.service));
      const trips = [trip];
      for (let i = parts.length - 1; i >= 0; i--) {
        if (overlap(parts[i].days, days)) {
          trips.unshift(...parts[i].trips);
          days = Buffer.from(days.map((byte, j) => byte | (parts[i].days[j] ?? 0)));
          parts.splice(i, 1);
        }
      }
      parts.push({ trips, days });
    }
    for (const part of parts) {
      const [kept, ...others] = [...part.trips].sort((a, b) => a.id.localeCompare(b.id));
      if (!others.length) {
        result.push(kept);
        continue;
      }
      const days = part.days.toString('base64');
      let service = byDays.get(days);
      if (service === undefined) {
        service = services.length;
        services.push({ id: part.trips.map((trip) => services[trip.service].id).sort().join('|'), days });
        byDays.set(days, service);
      }
      result.push({ ...kept, service });
      merged += others.length;
    }
  }
  if (merged) log(`${merged} duplicate trip(s) merged: the same boat listed twice on overlapping days`);
  return result;
}

export async function buildPackage(
  zipPath: string,
  feedName: string,
  lake: LakeConfig,
  log: (message: string) => void = () => {},
): Promise<TimetablePackage> {
  // 1. The lake's operator, then its boat routes and trips.
  const wantedAgencyIds = lake.agencyId ? (Array.isArray(lake.agencyId) ? lake.agencyId : [lake.agencyId]) : null;
  const agencyIds = new Set<string>();
  await readTable(zipPath, 'agency.txt', () => true, (row) => {
    const matches = wantedAgencyIds ? wantedAgencyIds.includes(row.agency_id) : row.agency_name.includes(lake.agencyNameIncludes);
    if (matches) agencyIds.add(row.agency_id);
  });
  if (agencyIds.size === 0) {
    throw new Error(`No operator matching ${wantedAgencyIds ? `agency_id "${wantedAgencyIds.join(',')}"` : `"${lake.agencyNameIncludes}"`} in the feed`);
  }

  const routes = new Map<string, { line: string; category: string; agency: string }>();
  await readTable(zipPath, 'routes.txt', () => true, (row) => {
    if (agencyIds.has(row.agency_id) && lake.boatCategories.includes(row.route_desc)) {
      routes.set(row.route_id, { line: row.route_short_name, category: row.route_desc, agency: row.agency_id });
    }
  });

  const trips = new Map<string, Row>();
  await readTable(zipPath, 'trips.txt', (routeId) => routes.has(routeId), (row) => trips.set(row.trip_id, row));
  log(`operator ${[...agencyIds].join(',')}: ${routes.size} boat routes, ${trips.size} trips`);
  if (trips.size === 0) throw new Error('No trips found: refusing to build an empty package');

  // 2. Their stop times (the big file), then the stops they use.
  const stopTimes = new Map<string, Row[]>();
  const rows = await readTable(zipPath, 'stop_times.txt', (tripId) => trips.has(tripId), (row) => {
    const list = stopTimes.get(row.trip_id) ?? [];
    list.push(row);
    stopTimes.set(row.trip_id, list);
  });
  log(`${rows} stop times`);

  const stopIds = new Set([...stopTimes.values()].flatMap((list) => list.map((row) => row.stop_id)));
  const stopRows = new Map<string, Row>();
  await readTable(zipPath, 'stops.txt', (id) => stopIds.has(id), (row) => stopRows.set(row.stop_id, row));

  // 3. Running days.
  const serviceIds = new Set([...trips.values()].map((trip) => trip.service_id));
  const calendars = new Map<string, Row>();
  await readTable(zipPath, 'calendar.txt', (id) => serviceIds.has(id), (row) => calendars.set(row.service_id, row));
  const exceptions = new Map<string, { added: string[]; removed: string[] }>();
  await readTable(zipPath, 'calendar_dates.txt', (id) => serviceIds.has(id), (row) => {
    const entry = exceptions.get(row.service_id) ?? { added: [], removed: [] };
    (row.exception_type === '1' ? entry.added : entry.removed).push(row.date);
    exceptions.set(row.service_id, entry);
  });

  const startMs = Math.min(...[...calendars.values()].map((c) => parseGtfsDate(c.start_date)));
  const endMs = Math.max(...[...calendars.values()].map((c) => parseGtfsDate(c.end_date)));
  const dayCount = Math.round((endMs - startMs) / DAY_MS) + 1;
  const serviceList: TimetableService[] = [...serviceIds].sort().map((id) => ({
    id,
    days: serviceBitmap(calendars.get(id)!, exceptions.get(id) ?? { added: [], removed: [] }, startMs, dayCount),
  }));
  const serviceIndex = new Map(serviceList.map((service, i) => [service.id, i]));

  // 4. Stops: one entry per pier (the app's id is the stop's didok number), not per landing.
  const stopInfo = new Map<string, { name: string; lat: number; lon: number; platforms: Map<string, { lat: number; lon: number }>; lines: Set<string> }>();
  const pierId = (stopId: string): string => {
    const didok = stopRows.get(stopId)?.didok ?? '';
    if (!/^\d{7}$/.test(didok)) throw new Error(`Stop ${stopId} has no usable didok number ("${didok}")`);
    return didok;
  };
  let tripList: (TimetableTrip & { pierIds: string[]; block: string })[] = [];
  for (const [tripId, trip] of trips) {
    const route = routes.get(trip.route_id)!;
    const calls = [...(stopTimes.get(tripId) ?? [])].sort((a, b) => Number(a.stop_sequence) - Number(b.stop_sequence));
    const pierIds: string[] = [];
    const stops: TimetableStopTime[] = calls.map((call) => {
      const row = stopRows.get(call.stop_id)!;
      const id = pierId(call.stop_id);
      const info = stopInfo.get(id) ?? {
        name: row.stop_name,
        lat: Number(row.stop_lat),
        lon: Number(row.stop_lon),
        platforms: new Map<string, { lat: number; lon: number }>(),
        lines: new Set<string>(),
      };
      if (row.platform_code) info.platforms.set(row.platform_code, { lat: Number(row.stop_lat), lon: Number(row.stop_lon) });
      info.lines.add(route.line);
      stopInfo.set(id, info);
      pierIds.push(id);
      const departure = call.departure_time ? seconds(call.departure_time) : seconds(call.arrival_time);
      const arrival = call.arrival_time ? seconds(call.arrival_time) : departure;
      return [-1, arrival, departure, row.platform_code || null];
    });
    tripList.push({
      id: tripId,
      line: route.line,
      // Empty for another operator's trip on a lake whose boat names come from one operator's
      // deployments (lake.kursAgencies): its trip numbers can equal theirs, and clients look a
      // boat up by Kurs alone.
      kurs: lake.kursAgencies && !lake.kursAgencies.includes(route.agency) ? '' : /^\d+$/.test(trip.trip_short_name) ? String(Number(trip.trip_short_name)) : trip.trip_short_name,
      headsign: trip.trip_headsign,
      service: serviceIndex.get(trip.service_id)!,
      stops,
      pierIds,
      block: trip.block_id ?? '',
    });
  }
  tripList = joinThroughBoats(tripList, log);
  tripList = mergeDuplicateTrips(tripList, serviceList, log);

  const sortedIds = [...stopInfo.keys()].sort();
  const stopIndex = new Map(sortedIds.map((id, i) => [id, i]));
  const stops: TimetableStop[] = sortedIds.map((id) => {
    const info = stopInfo.get(id)!;
    // Each pier's own position, when the feed places at least two of them apart.
    const piers: TimetablePier[] = [...info.platforms]
      .map(([code, at]) => ({ code, ...at }))
      .sort((a, b) => a.code.localeCompare(b.code, 'en', { numeric: true }));
    const apart = new Set(piers.map((pier) => `${pier.lat},${pier.lon}`)).size > 1;
    return {
      id,
      name: info.name,
      shortName: pierLabel({ id, name: info.name }),
      lat: info.lat,
      lon: info.lon,
      hasMultiplePiers: info.platforms.size > 1,
      ...(piers.length > 1 && apart ? { piers } : {}),
    };
  });
  const finishedTrips: TimetableTrip[] = tripList
    .map(({ pierIds, block: _block, ...trip }) => {
      trip.stops.forEach((call, i) => (call[0] = stopIndex.get(pierIds[i])!));
      return trip;
    })
    .sort((a, b) => a.line.localeCompare(b.line) || a.stops[0][2] - b.stops[0][2] || a.id.localeCompare(b.id));

  const lines: TimetableLine[] = [...new Map([...routes.values()].map((r) => [r.line, r.category])).entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, category]) => ({ id, category }));

  return {
    schemaVersion: TIMETABLE_SCHEMA_VERSION,
    lakeId: lake.id,
    source: { name: 'opentransportdata.swiss GTFS', feed: feedName },
    validFrom: toIsoDate(startMs),
    validUntil: toIsoDate(endMs),
    timezone: 'Europe/Zurich',
    settings: {
      minTransferMinutes: lake.minTransferMinutes,
      maxWaitMinutes: lake.maxWaitMinutes,
      transferMinutesByStop: lake.transferMinutesByStop,
      hubs: sortedIds.filter((id) => stopInfo.get(id)!.lines.size >= 2),
    },
    stops,
    lines,
    services: serviceList,
    trips: finishedTrips,
  };
}
