// What the pier and route pages say about a day (src/places.ts): the boats leaving a pier, where they
// go and how long that takes, and the trips between two piers. Pure, from the same packages and
// search as the rest of the site, so a page never says something the search would not show.

import { findDepartures, findItineraries, type Departure, type Itinerary, type SearchIndex } from './search.ts';

const DAY = 86_400;
const DAY_MS = 86_400_000;

export const addDays = (date: string, days: number): string =>
  new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);

const covers = (index: SearchIndex, date: string) => date >= index.pkg.validFrom && date <= index.pkg.validUntil;

export interface Destination {
  stopId: string;
  /** Boats that day going there without a change. */
  boats: number;
  /** The shortest of those trips, in seconds. */
  fastestSec: number;
}

export interface PierDay {
  date: string;
  /** The day's boats leaving the pier, earliest first (seconds after that day's midnight). */
  departures: Departure[];
  /** Where those boats go, by pier, without a change. */
  destinations: Destination[];
}

/** The boats leaving `pierId` on `date`, read from every package that serves it. */
export function pierDay(indexes: SearchIndex[], pierId: string, date: string): PierDay {
  const departures = new Map<string, Departure>();
  const destinations = new Map<string, { trips: Set<string>; fastestSec: number }>();
  for (const index of indexes) {
    if (!covers(index, date) || !index.stopIds.includes(pierId)) continue;
    const trips = new Map(index.pkg.trips.map((trip) => [trip.id, trip]));
    const pierIndex = index.stopIds.indexOf(pierId);
    for (const departure of findDepartures(index, { from: pierId, date, afterSec: 0, limit: 1000 })) {
      if (departure.departureSec >= DAY) break;
      const key = `${departure.departureSec}|${departure.destinationStopId}|${departure.kurs}`;
      if (departures.has(key)) continue;
      departures.set(key, departure);
      const trip = trips.get(departure.tripId);
      if (!trip) continue;
      // The call this departure is (a round trip can call twice): the one leaving at this time.
      const calls = (exact: boolean) =>
        trip.stops.findIndex(
          ([stop, , leaves], k) => stop === pierIndex && k < trip.stops.length - 1 && (exact ? leaves === departure.departureSec : (departure.departureSec - leaves) % DAY === 0),
        );
      const exactCall = calls(true);
      const at = exactCall >= 0 ? exactCall : calls(false);
      if (at < 0) continue;
      for (let k = at + 1; k < trip.stops.length; k++) {
        const stopId = index.stopIds[trip.stops[k][0]];
        if (stopId === pierId) break;
        const seconds = trip.stops[k][1] - trip.stops[at][2];
        const entry = destinations.get(stopId) ?? { trips: new Set<string>(), fastestSec: Infinity };
        entry.trips.add(key);
        entry.fastestSec = Math.min(entry.fastestSec, seconds);
        destinations.set(stopId, entry);
      }
    }
  }
  return {
    date,
    departures: [...departures.values()].sort((a, b) => a.departureSec - b.departureSec),
    destinations: [...destinations.entries()]
      .map(([stopId, { trips, fastestSec }]) => ({ stopId, boats: trips.size, fastestSec }))
      .sort((a, b) => a.fastestSec - b.fastestSec),
  };
}

/**
 * The first day from `date` on with a boat leaving the pier, as far as the packages reach (a
 * summer-only pier seen in December finds its first boat in spring); null if none. The search looks
 * a week ahead at a time, so the first departure it finds names the day.
 */
export function nextPierDay(indexes: SearchIndex[], pierId: string, date: string): PierDay | null {
  const until = indexes.reduce((last, index) => (index.pkg.validUntil > last ? index.pkg.validUntil : last), '');
  for (let day = date; day <= until; day = addDays(day, 7)) {
    let first: string | null = null;
    for (const index of indexes) {
      if (!index.stopIds.includes(pierId) || day > index.pkg.validUntil) continue;
      const from = day < index.pkg.validFrom ? index.pkg.validFrom : day;
      const [next] = findDepartures(index, { from: pierId, date: from, afterSec: 0, limit: 1 });
      if (!next) continue;
      const found = addDays(from, Math.floor(next.departureSec / DAY));
      if (!first || found < first) first = found;
    }
    if (first) return pierDay(indexes, pierId, first);
  }
  return null;
}

/** Every trip from `from` to `to` leaving on `date` (direct or with changes), earliest first. */
export function routeDay(indexes: SearchIndex[], from: string, to: string, date: string): Itinerary[] {
  const trips = new Map<string, Itinerary>();
  for (const index of indexes) {
    if (!covers(index, date) || !index.stopIds.includes(from) || !index.stopIds.includes(to)) continue;
    for (const itinerary of findItineraries(index, { from, to, date, afterSec: 0, limit: 500 })) {
      if (itinerary.departureSec >= DAY) break;
      trips.set(itinerary.legs.map((leg) => `${leg.departureSec}>${leg.arrivalSec}@${leg.fromStopId}`).join('|'), itinerary);
    }
  }
  return [...trips.values()].sort((a, b) => a.departureSec - b.departureSec || a.arrivalSec - b.arrivalSec);
}

/** The first day from `date` on with a trip between the two piers, as far as the packages reach. */
export function nextRouteDay(indexes: SearchIndex[], from: string, to: string, date: string): { date: string; trips: Itinerary[] } | null {
  const until = indexes.reduce((last, index) => (index.pkg.validUntil > last ? index.pkg.validUntil : last), '');
  for (let day = date; day <= until; day = addDays(day, 7)) {
    let first: string | null = null;
    for (const index of indexes) {
      if (!index.stopIds.includes(from) || !index.stopIds.includes(to) || day > index.pkg.validUntil) continue;
      const start = day < index.pkg.validFrom ? index.pkg.validFrom : day;
      const [next] = findItineraries(index, { from, to, date: start, afterSec: 0, limit: 1 });
      if (!next) continue;
      const found = addDays(start, Math.floor(next.departureSec / DAY));
      if (!first || found < first) first = found;
    }
    if (first) return { date: first, trips: routeDay(indexes, from, to, first) };
  }
  return null;
}

/** The duration most trips take (the median), in seconds. */
export function usualDuration(trips: Itinerary[]): number {
  const durations = trips.map((trip) => trip.arrivalSec - trip.departureSec).sort((a, b) => a - b);
  return durations[Math.floor((durations.length - 1) / 2)] ?? 0;
}
