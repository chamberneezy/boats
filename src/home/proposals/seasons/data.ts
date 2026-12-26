// Proposal F, "Summer and winter": every figure it shows, worked out from a lake's real published
// days (the kit's dayOf / pickDate on the lake's timetable package). Nothing here is typed in by hand.
import { useEffect, useMemo, useState } from 'react';
import { getTimetable } from '../../../timetable/client';
import type { SearchIndex } from '../../../timetable/search';
import { dayOf, pickDate, type LakeDay } from '../kit';

export type Season = 'summer' | 'winter';
export const SEASONS: Season[] = ['summer', 'winter'];

/** The lake's search index, with a status so a lake that can't be read is hidden, not faked. */
export function useIndex(lakeId: string, enabled = true): { index: SearchIndex | null; status: 'loading' | 'ready' | 'none' } {
  const [state, setState] = useState<{ index: SearchIndex | null; status: 'loading' | 'ready' | 'none' }>({ index: null, status: 'loading' });
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    getTimetable(lakeId)
      .then((loaded) => live && setState(loaded ? { index: loaded.index, status: 'ready' } : { index: null, status: 'none' }))
      .catch(() => live && setState({ index: null, status: 'none' }));
    return () => {
      live = false;
    };
  }, [lakeId, enabled]);
  return state;
}

/** The lake's summer and winter Wednesdays (the nearest the package covers). */
export function useSeasonDays(index: SearchIndex | null): Record<Season, LakeDay> | null {
  return useMemo(() => (index ? { summer: dayOf(index, pickDate(index, 'summer')), winter: dayOf(index, pickDate(index, 'winter')) } : null), [index]);
}

const ms = (date: string) => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10));
const fmt = (date: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(ms(date));
/** "Wednesday 14 July 2027" */
export const longDate = (date: string) => fmt(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
/** "14 July 2027" */
export const shortDate = (date: string) => fmt(date, { day: 'numeric', month: 'long', year: 'numeric' });
/** "14 July" */
export const dayMonth = (date: string) => fmt(date, { day: 'numeric', month: 'long' });
/** "July" */
export const monthName = (date: string) => fmt(date, { month: 'long' });

export interface FirstBoat {
  at: number;
  arr: number;
  from: string;
  fromId: string;
  to: string;
}

export interface DayStats {
  date: string;
  trips: number;
  piers: number;
  departures: number;
  /** Departures in each hour after the day's midnight (index = hour; past 24 runs on). */
  hours: number[];
  peak: number;
  peakHours: number[];
  first: FirstBoat | null;
  last: { at: number; from: string; fromId: string } | null;
  /** The minute the day's last boat arrives. */
  end: number;
  /** Departures from one pier, sorted; by pier id. */
  from: (pierId: string) => number[];
}

export function statsOf(day: LakeDay): DayStats {
  const names = new Map(day.stops.map((s) => [s.id, s.name]));
  const hours: number[] = Array.from({ length: 30 }, () => 0);
  const byPier = new Map<string, number[]>();
  let last: DayStats['last'] = null;
  let end = 0;
  let departures = 0;
  for (const trip of day.trips) {
    trip.calls.forEach((call, i) => {
      if (i === trip.calls.length - 1) {
        end = Math.max(end, call.arr);
        return;
      }
      departures++;
      hours[Math.min(29, Math.floor(call.dep / 60))]++;
      const list = byPier.get(call.stopId) ?? [];
      list.push(call.dep);
      byPier.set(call.stopId, list);
      if (!last || call.dep > last.at) last = { at: call.dep, from: names.get(call.stopId) ?? '', fromId: call.stopId };
    });
  }
  byPier.forEach((list) => list.sort((a, b) => a - b));
  const peak = Math.max(0, ...hours);
  const firstTrip = day.trips[0];
  const first: FirstBoat | null =
    firstTrip && firstTrip.calls.length > 1
      ? {
          at: firstTrip.calls[0].dep,
          arr: firstTrip.calls[1].arr,
          from: names.get(firstTrip.calls[0].stopId) ?? '',
          fromId: firstTrip.calls[0].stopId,
          to: names.get(firstTrip.calls[1].stopId) ?? '',
        }
      : null;
  return {
    date: day.date,
    trips: day.trips.length,
    piers: day.stops.length,
    departures,
    hours,
    peak,
    peakHours: peak > 0 ? hours.flatMap((n, h) => (n === peak ? [h] : [])) : [],
    first,
    last,
    end,
    from: (pierId) => byPier.get(pierId) ?? [],
  };
}

/** Hours with no departure between the day's first and last departure, merged into ranges. */
export function quietHours(stats: DayStats): [number, number][] {
  const busy = stats.hours.flatMap((n, h) => (n > 0 ? [h] : []));
  if (busy.length < 2) return [];
  const out: [number, number][] = [];
  for (let h = busy[0] + 1; h < busy[busy.length - 1]; h++) {
    if (stats.hours[h] > 0) continue;
    const open = out[out.length - 1];
    if (open && open[1] === h) open[1] = h + 1;
    else out.push([h, h + 1]);
  }
  return out;
}
