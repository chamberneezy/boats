// One real day of a lake, ready to play back: every trip with its first and last minute, every
// departure from a pier, how many boats are out each minute, the busiest moment, and the boat
// positions at any minute (along each leg's way through the water). All from the kit's LakeDay.
import { useEffect, useState } from 'react';
import type { DayStop, DayTrip, LakeDay } from '../kit';
import type { Box, Pt, Water } from './water';
import { pierPoint } from './water';

export type DayKey = 'today' | 'summer' | 'winter';

export interface Departure {
  t: number;
  tripId: string;
  stopId: string;
  toId: string;
  from: string;
  to: string;
  roundTrip: boolean;
}

export interface Played {
  key: DayKey;
  day: LakeDay;
  stops: Map<string, DayStop>;
  trips: DayTrip[];
  deps: Departure[];
  /** Boats out at each minute from `start` (index = minute - start). */
  counts: Int16Array;
  start: number;
  peak: { t: number; n: number };
  first: DayTrip;
  lastArrival: DayTrip;
  lastDep: Departure;
  callsAt: Map<string, number>;
}

export const firstDep = (trip: DayTrip) => trip.calls[0].dep;
export const lastArr = (trip: DayTrip) => trip.calls[trip.calls.length - 1].arr;

/** The whole timeline every day is drawn on (minutes after midnight). */
export interface Span {
  start: number;
  end: number;
}

export function spanOf(days: (LakeDay | null)[]): Span {
  let start = 360;
  let end = 1440;
  for (const day of days) {
    for (const trip of day?.trips ?? []) {
      start = Math.min(start, Math.floor((firstDep(trip) - 10) / 60) * 60);
      end = Math.max(end, Math.ceil((lastArr(trip) + 10) / 30) * 30);
    }
  }
  return { start: Math.max(0, start), end };
}

export function playDay(key: DayKey, day: LakeDay, span: Span): Played | null {
  if (!day.trips.length) return null;
  const stops = new Map(day.stops.map((s) => [s.id, s]));
  const name = (id: string) => stops.get(id)?.name ?? '';
  const deps: Departure[] = [];
  const callsAt = new Map<string, number>();
  for (const trip of day.trips) {
    const last = trip.calls[trip.calls.length - 1].stopId;
    trip.calls.forEach((call, i) => {
      callsAt.set(call.stopId, (callsAt.get(call.stopId) ?? 0) + 1);
      if (i === trip.calls.length - 1) return;
      deps.push({ t: call.dep, tripId: trip.id, stopId: call.stopId, toId: last, from: name(call.stopId), to: name(last), roundTrip: call.stopId === last });
    });
  }
  deps.sort((a, b) => a.t - b.t || a.from.localeCompare(b.from));
  const counts = new Int16Array(span.end - span.start + 1);
  for (const trip of day.trips) {
    const a = Math.max(span.start, firstDep(trip));
    const b = Math.min(span.end, lastArr(trip));
    for (let m = a; m <= b; m++) counts[m - span.start]++;
  }
  let peak = { t: span.start, n: -1 };
  counts.forEach((n, i) => {
    if (n > peak.n) peak = { t: span.start + i, n };
  });
  const first = day.trips.reduce((a, b) => (firstDep(b) < firstDep(a) ? b : a));
  const lastArrival = day.trips.reduce((a, b) => (lastArr(b) > lastArr(a) ? b : a));
  return { key, day, stops, trips: day.trips, deps, counts, start: span.start, peak, first, lastArrival, lastDep: deps[deps.length - 1], callsAt };
}

export const countAt = (played: Played, t: number) => played.counts[Math.round(t) - played.start] ?? 0;

// ── ways through the water ──

export interface Way {
  pts: Pt[];
  cum: number[];
  len: number;
}

const legKey = (a: string, b: string) => `${a}>${b}`;

function toWay(pts: Pt[]): Way {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, len: cum[cum.length - 1] };
}

export function pointOn(way: Way, f: number): { p: Pt; i: number } {
  const target = Math.max(0, Math.min(1, f)) * way.len;
  let i = 1;
  while (i < way.cum.length - 1 && way.cum[i] < target) i++;
  const seg = way.cum[i] - way.cum[i - 1] || 1;
  const k = (target - way.cum[i - 1]) / seg;
  const a = way.pts[i - 1], b = way.pts[i];
  return { p: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], i };
}

export interface Geometry {
  points: Map<string, Pt>;
  ways: Map<string, Way>;
  way: (a: string, b: string) => Way | null;
  /** The lake's own water, framed (the same for every day, so switching days never moves the map). */
  box: Box;
  version: number;
}

/** Pier points and each leg's way through the water, worked out a few legs at a time. */
export function useGeometry(water: Water | null, days: (LakeDay | null)[]): Geometry | null {
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const signature = days.map((d) => (d ? `${d.date}:${d.trips.length}` : '-')).join('|');
  useEffect(() => {
    if (!water) return;
    const points = new Map<string, Pt>();
    const pairs = new Set<string>();
    for (const day of days) {
      if (!day) continue;
      for (const stop of day.stops) points.set(stop.id, pierPoint(water, stop.lat, stop.lon));
      for (const trip of day.trips)
        for (let i = 0; i + 1 < trip.calls.length; i++) {
          const a = trip.calls[i].stopId, b = trip.calls[i + 1].stopId;
          if (a !== b) pairs.add(a < b ? legKey(a, b) : legKey(b, a));
        }
    }
    const ways = new Map<string, Way>();
    const straight = new Map<string, Way>();
    const way = (a: string, b: string): Way | null => {
      const found = ways.get(legKey(a, b));
      if (found) return found;
      const k = legKey(a, b);
      let s = straight.get(k);
      const pa = points.get(a), pb = points.get(b);
      if (!s && pa && pb) {
        s = toWay([pa, pb]);
        straight.set(k, s);
      }
      return s ?? null;
    };
    let version = 0;
    const box = water.frame([...points.values()]);
    setGeometry({ points, ways, way, box, version });
    const todo = [...pairs];
    let live = true;
    let timer = 0;
    const step = () => {
      if (!live) return;
      const until = performance.now() + 12;
      while (todo.length && performance.now() < until) {
        const [a, b] = todo.shift()!.split('>');
        const pa = points.get(a), pb = points.get(b);
        if (!pa || !pb) continue;
        const pts = water.way(pa, pb);
        if (!pts) continue;
        ways.set(legKey(a, b), toWay(pts));
        ways.set(legKey(b, a), toWay([...pts].reverse()));
      }
      version++;
      if (!todo.length || version % 6 === 0) setGeometry({ points, ways, way, box, version });
      if (todo.length) timer = window.setTimeout(step, 0);
    };
    timer = window.setTimeout(step, 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the days are keyed by their signature
  }, [water, signature]);
  return geometry;
}

export interface BoatAt {
  trip: DayTrip;
  p: Pt;
  moving: boolean;
  /** The leg it is on (from call index), and how far along it is, for its wake. */
  leg: number;
  f: number;
}

const ease = (f: number) => f + (f * f * (3 - 2 * f) - f) * 0.55;

export function boatAt(trip: DayTrip, t: number, geometry: Geometry): BoatAt | null {
  const calls = trip.calls;
  if (t < calls[0].dep || t > calls[calls.length - 1].arr) return null;
  for (let i = 0; i < calls.length; i++) {
    const a = calls[i];
    if (t <= a.dep) {
      const p = geometry.points.get(a.stopId);
      return p ? { trip, p, moving: false, leg: i, f: 0 } : null;
    }
    const b = calls[i + 1];
    if (b && t < b.arr) {
      const way = geometry.way(a.stopId, b.stopId);
      if (!way) return null;
      const f = ease((t - a.dep) / Math.max(1, b.arr - a.dep));
      return { trip, p: pointOn(way, f).p, moving: true, leg: i, f };
    }
  }
  const p = geometry.points.get(calls[calls.length - 1].stopId);
  return p ? { trip, p, moving: false, leg: calls.length - 1, f: 0 } : null;
}
