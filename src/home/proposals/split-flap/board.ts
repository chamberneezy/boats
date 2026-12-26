// The board's data: a lake's real day from its timetable package, duplicate trips removed, and a
// pier's next departures (today's, then the next day with boats).
import { useEffect, useState } from 'react';
import { getTimetable } from '../../../timetable/client';
import type { SearchIndex } from '../../../timetable/search';
import { dayOf, departuresFrom, type LakeDay } from '../kit';

export type IndexState = { status: 'loading' } | { status: 'ready'; index: SearchIndex } | { status: 'failed' };

export function useIndexState(lakeId: string): IndexState {
  const [state, setState] = useState<IndexState>({ status: 'loading' });
  useEffect(() => {
    let live = true;
    getTimetable(lakeId)
      .then((loaded) => live && setState(loaded ? { status: 'ready', index: loaded.index } : { status: 'failed' }))
      .catch(() => live && setState({ status: 'failed' }));
    return () => {
      live = false;
    };
  }, [lakeId]);
  return state;
}

/**
 * The package can list the same trip twice (two calendar entries for one Kurs on one day): keep one
 * per Kurs and first departure. A trip without a Kurs (a second operator's) is told apart by its
 * first and last pier too.
 */
export function cleanDay(index: SearchIndex, date: string): LakeDay {
  const day = dayOf(index, date);
  const seen = new Set<string>();
  const trips = day.trips.filter((trip) => {
    const first = trip.calls[0];
    const key = trip.kurs ? `${trip.kurs}|${first.dep}` : `|${first.stopId}|${first.dep}|${trip.calls[trip.calls.length - 1].stopId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { ...day, trips };
}

export interface BoardRow {
  key: string;
  dep: number;
  arr: number;
  to: string; // the trip's last pier, or "Round trip" when it ends where it started from this pier
  date: string;
}

export function boardRows(day: LakeDay, stopId: string, fromMinute: number, count: number): BoardRow[] {
  const names = new Map(day.stops.map((stop) => [stop.id, stop.name]));
  return departuresFrom(day, stopId, fromMinute, count).map(({ trip, at }) => {
    const last = trip.calls[trip.calls.length - 1];
    return {
      key: `${day.date}|${trip.id}|${at}`,
      dep: at,
      arr: last.arr,
      to: last.stopId === stopId ? 'Round trip' : (names.get(last.stopId) ?? ''),
      date: day.date,
    };
  });
}

const DAY_MS = 86_400_000;
export const addDays = (date: string, days: number) => new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) + days * DAY_MS).toISOString().slice(0, 10);

/** The first day after `date` (within a week and the package) with boats from the pier, and its first departures. */
export function nextDayRows(index: SearchIndex, date: string, stopId: string, count: number): { date: string; rows: BoardRow[] } | null {
  for (let i = 1; i <= 7; i++) {
    const next = addDays(date, i);
    if (next > index.pkg.validUntil) return null;
    const rows = boardRows(cleanDay(index, next), stopId, 0, count);
    if (rows.length) return { date: next, rows };
  }
  return null;
}

/** "Saturday 26 December 2026" */
export const longDate = (date: string, year = true) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' });
