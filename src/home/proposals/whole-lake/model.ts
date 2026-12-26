// The facts the page shows, all computed from Lake Lucerne's published timetable package: the
// Luzern -> Flüelen trip it follows, how many trips call at each of its piers on a summer and a
// winter day, where one boat goes from each pier, and today's trips.
import { useEffect, useMemo, useState } from 'react';
import { getTimetable } from '../../../timetable/client';
import type { SearchIndex } from '../../../timetable/search';
import { dayOf, pickDate, todayInSwitzerland, type DayTrip, type LakeDay } from '../kit';

export const LAKE = 'lake-lucerne';
export const LUZERN = '8508492';
export const FLUELEN = '8508476';
/** The design follows the 11:12 from Luzern; another day's closest full trip stands in for it. */
const WANTED_DEPARTURE = 11 * 60 + 12;

export interface TripStop {
  id: string;
  name: string;
  lat: number;
  lon: number;
  arr: number;
  dep: number;
}

export interface PierInfo {
  summer: number; // trips calling here on the summer day
  winter: number; // ... on the winter day
  reach: number; // piers one boat goes on to from here, that summer day
  first: number | null; // first departure from here (minutes)
  last: number | null;
}

export interface Model {
  index: SearchIndex;
  summer: LakeDay;
  winter: LakeDay;
  today: LakeDay;
  trip: DayTrip; // the whole trip as published
  stops: TripStop[]; // its calls from Luzern to Flüelen
  fullSummer: DayTrip[]; // every trip that goes from Luzern to Flüelen without a change that day
  fullWinter: DayTrip[];
  fullToday: DayTrip[];
  piers: Map<string, PierInfo>;
  ferries: { summer: number; winter: number };
  maxCount: number;
}

export type Status = { state: 'loading' } | { state: 'none' } | { state: 'ready'; model: Model };

/** The part of a trip from Luzern to Flüelen, or null when it doesn't go that way. */
function slice(trip: DayTrip): [number, number] | null {
  const i = trip.calls.findIndex((c) => c.stopId === LUZERN);
  if (i < 0) return null;
  const j = trip.calls.findIndex((c, k) => k > i && c.stopId === FLUELEN);
  return j > i ? [i, j] : null;
}

const fullTrips = (day: LakeDay) => day.trips.filter((t) => slice(t) !== null);

function countAt(day: LakeDay): Map<string, number> {
  const out = new Map<string, number>();
  for (const trip of day.trips) for (const id of new Set(trip.calls.map((c) => c.stopId))) out.set(id, (out.get(id) ?? 0) + 1);
  return out;
}

function build(index: SearchIndex): Model | null {
  const summer = dayOf(index, pickDate(index, 'summer'));
  const winter = dayOf(index, pickDate(index, 'winter'));
  const today = dayOf(index, pickDate(index, 'today'));
  const fullSummer = fullTrips(summer);
  if (!fullSummer.length) return null;
  // The trip the design names if it runs, else the full trip leaving Luzern closest to it; among
  // equals the one calling at most piers.
  const depOf = (t: DayTrip) => t.calls[slice(t)![0]].dep;
  const span = (t: DayTrip) => slice(t)![1] - slice(t)![0];
  const trip = fullSummer
    .slice()
    .sort((a, b) => Math.abs(depOf(a) - WANTED_DEPARTURE) - Math.abs(depOf(b) - WANTED_DEPARTURE) || span(b) - span(a))[0];
  const [i, j] = slice(trip)!;
  const byId = new Map(summer.stops.map((s) => [s.id, s]));
  const stops: TripStop[] = [];
  for (const call of trip.calls.slice(i, j + 1)) {
    const stop = byId.get(call.stopId);
    if (!stop) return null;
    stops.push({ id: stop.id, name: stop.name, lat: stop.lat, lon: stop.lon, arr: call.arr, dep: call.dep });
  }

  const summerCount = countAt(summer);
  const winterCount = countAt(winter);
  const piers = new Map<string, PierInfo>();
  for (const s of stops) {
    const reach = new Set<string>();
    let first: number | null = null;
    let last: number | null = null;
    for (const t of summer.trips)
      t.calls.forEach((c, k) => {
        if (c.stopId !== s.id || k === t.calls.length - 1) return;
        first = first === null ? c.dep : Math.min(first, c.dep);
        last = last === null ? c.dep : Math.max(last, c.dep);
        for (const later of t.calls.slice(k + 1)) if (later.stopId !== s.id) reach.add(later.stopId);
      });
    piers.set(s.id, { summer: summerCount.get(s.id) ?? 0, winter: winterCount.get(s.id) ?? 0, reach: reach.size, first, last });
  }
  const ferries = {
    summer: summer.trips.filter((t) => t.category === 'FAE').length,
    winter: winter.trips.filter((t) => t.category === 'FAE').length,
  };
  const maxCount = Math.max(1, ...[...piers.values()].map((p) => Math.max(p.summer, p.winter)));
  return { index, summer, winter, today, trip, stops, fullSummer, fullWinter: fullTrips(winter), fullToday: fullTrips(today), piers, ferries, maxCount };
}

export function useModel(): Status {
  const [index, setIndex] = useState<SearchIndex | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void getTimetable(LAKE)
      .then((loaded) => live && setIndex(loaded ? loaded.index : null))
      .catch(() => live && setIndex(null));
    return () => {
      live = false;
    };
  }, []);
  return useMemo<Status>(() => {
    if (index === undefined) return { state: 'loading' };
    const model = index ? build(index) : null;
    return model ? { state: 'ready', model } : { state: 'none' };
  }, [index]);
}

/** Luzern's departure of a full trip. */
export const leavesLuzern = (t: DayTrip) => t.calls[slice(t)![0]].dep;

// ---- Words ---------------------------------------------------------------------------------------

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dateOf = (iso: string) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
/** "Wednesday 14 July 2027" */
export const longDate = (iso: string) => {
  const d = dateOf(iso);
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
/** "Wed 14 Jul 2027" */
export const shortDate = (iso: string) => {
  const d = dateOf(iso);
  return `${WEEKDAYS[d.getUTCDay()].slice(0, 3)} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`;
};
/** "14 July 2027" */
export const dayMonthYear = (iso: string) => {
  const d = dateOf(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
export const weekdayOf = (iso: string) => WEEKDAYS[dateOf(iso).getUTCDay()];
export const monthOf = (iso: string) => MONTHS[dateOf(iso).getUTCMonth()];
export const isToday = (iso: string) => iso === todayInSwitzerland();

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
export const inWords = (n: number) => NUMBER_WORDS[n] ?? String(n);
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "2 h 43 min", "35 min" */
export const duration = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} h ${m} min` : `${m} min`;
};
