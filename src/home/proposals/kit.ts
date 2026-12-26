// Shared, real data for the Home design proposals (/preview/home/<id>). Every number a proposal shows
// comes from here: the lakes' published timetable packages (the same ones the search uses) and the
// relief files' true lake shapes. Nothing in here is invented or sampled by hand.
import { useEffect, useState } from 'react';
import { getTimetable } from '../../timetable/client';
import type { SearchIndex } from '../../timetable/search';
import type { TimetablePackage } from '../../timetable/types';
import { zurichNow } from '../../timetable/zurich';
import { RELIEF_LAKES } from '../../data/reliefLakes';
import { LAKES } from '../../lakes';

export interface DayStop {
  id: string;
  name: string; // the short name riders see
  lat: number;
  lon: number;
}

/** One stop call: the pier, arrival and departure in minutes after the day's midnight (Swiss time). */
export interface DayCall {
  stopId: string;
  arr: number;
  dep: number;
}

export interface DayTrip {
  id: string;
  kurs: string;
  category: string; // BAT motor vessel, BAV paddle steamer, FAE car ferry
  headsign: string;
  calls: DayCall[];
}

export interface LakeDay {
  lakeId: string;
  date: string; // YYYY-MM-DD
  stops: DayStop[]; // only the piers some trip calls at that day
  trips: DayTrip[]; // sorted by first departure
  validFrom: string;
  validUntil: string;
}

const DAY_MS = 86_400_000;
const parse = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Today in Switzerland, YYYY-MM-DD. */
export const todayInSwitzerland = () => zurichNow().date;
/** Minutes after midnight now, Swiss time. */
export const minutesNow = () => Math.floor(zurichNow().secondsOfDay / 60);

/** Every trip that runs on `date`, with its calls, from a lake's package. */
export function dayOf(index: SearchIndex, date: string): LakeDay {
  const pkg: TimetablePackage = index.pkg;
  const dayIndex = Math.round((parse(date) - parse(pkg.validFrom)) / DAY_MS);
  const runs = (service: number) => {
    const bits = index.serviceBits[service];
    return dayIndex >= 0 && dayIndex >> 3 < bits.length && ((bits[dayIndex >> 3] >> (dayIndex & 7)) & 1) === 1;
  };
  const lineCategory = new Map(pkg.lines.map((line) => [line.id, line.category]));
  const used = new Set<number>();
  const trips: DayTrip[] = [];
  for (const trip of pkg.trips) {
    if (!runs(trip.service)) continue;
    trip.stops.forEach(([stop]) => used.add(stop));
    trips.push({
      id: trip.id,
      kurs: trip.kurs,
      category: lineCategory.get(trip.line) ?? 'BAT',
      headsign: trip.headsign,
      calls: trip.stops.map(([stop, arr, dep]) => ({ stopId: pkg.stops[stop].id, arr: Math.round(arr / 60), dep: Math.round(dep / 60) })),
    });
  }
  trips.sort((a, b) => a.calls[0].dep - b.calls[0].dep);
  const stops = pkg.stops
    .filter((_, i) => used.has(i))
    .map((stop) => ({ id: stop.id, name: stop.shortName, lat: stop.lat, lon: stop.lon }));
  return { lakeId: pkg.lakeId, date, stops, trips, validFrom: pkg.validFrom, validUntil: pkg.validUntil };
}

/** The lake's package and search index, or null while loading / when unreachable. */
export function useLakeIndex(lakeId: string): SearchIndex | null {
  const [index, setIndex] = useState<SearchIndex | null>(null);
  useEffect(() => {
    let live = true;
    void getTimetable(lakeId).then((loaded) => {
      if (live && loaded) setIndex(loaded.index);
    });
    return () => {
      live = false;
    };
  }, [lakeId]);
  return index;
}

/**
 * A representative day inside the package: `which` 'today', 'summer' (a Wednesday in mid-July) or
 * 'winter' (a Wednesday in mid-January). Seasons fall back to the nearest such Wednesday the package
 * covers, so the answer is always a real published day.
 */
export function pickDate(index: SearchIndex, which: 'today' | 'summer' | 'winter'): string {
  const { validFrom, validUntil } = index.pkg;
  if (which === 'today') {
    const today = todayInSwitzerland();
    return today < validFrom ? validFrom : today > validUntil ? validUntil : today;
  }
  const month = which === 'summer' ? 6 : 0;
  const from = parse(validFrom);
  const until = parse(validUntil);
  for (let year = new Date(from).getUTCFullYear(); year <= new Date(until).getUTCFullYear() + 1; year++) {
    let ms = Date.UTC(year, month, 12);
    while (new Date(ms).getUTCDay() !== 3) ms += DAY_MS; // Wednesday
    if (ms >= from && ms <= until) return iso(ms);
  }
  return which === 'summer' ? validUntil : validFrom;
}

/** A lake's day, loaded: `which` as in pickDate, or a YYYY-MM-DD date. */
export function useLakeDay(lakeId: string, which: 'today' | 'summer' | 'winter' | string = 'today'): LakeDay | null {
  const index = useLakeIndex(lakeId);
  if (!index) return null;
  const date = which === 'today' || which === 'summer' || which === 'winter' ? pickDate(index, which) : which;
  return dayOf(index, date);
}

/** Next departures from a pier at or after `fromMinute`: each with the trip and the call index. */
export function departuresFrom(day: LakeDay, stopId: string, fromMinute: number, count = 8) {
  const out: { trip: DayTrip; at: number; position: number }[] = [];
  for (const trip of day.trips) {
    trip.calls.forEach((call, position) => {
      if (call.stopId === stopId && position < trip.calls.length - 1 && call.dep >= fromMinute) out.push({ trip, at: call.dep, position });
    });
  }
  return out.sort((a, b) => a.at - b.at).slice(0, count);
}

/** Where a trip is at `minute`: between two calls (t from 0 to 1), at a call, or not sailing. */
export function positionAt(trip: DayTrip, minute: number): { from: string; to: string; t: number } | null {
  const calls = trip.calls;
  if (minute < calls[0].dep || minute > calls[calls.length - 1].arr) return null;
  for (let i = 0; i < calls.length - 1; i++) {
    const a = calls[i];
    const b = calls[i + 1];
    if (minute >= a.arr && minute <= a.dep) return { from: a.stopId, to: a.stopId, t: 0 };
    if (minute > a.dep && minute < b.arr) return { from: a.stopId, to: b.stopId, t: (minute - a.dep) / Math.max(1, b.arr - a.dep) };
  }
  const last = calls[calls.length - 1];
  return { from: last.stopId, to: last.stopId, t: 0 };
}

/** "09:05" from minutes after midnight (past 24:00 wraps). */
export const hhmm = (minutes: number) => {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

// ---- The real shape of a lake --------------------------------------------------------------------
// Each lake's relief files (public/hero/data/<key>.json + <key>-mask.png, built from OpenStreetMap
// by pipeline/relief/make-lake.mjs) give a Web-Mercator frame and a water mask: white is water.
// Draw the lake as an element with `lakeMaskStyle(shape)` (any colour, any size: the mask scales)
// and place piers with `project(shape, lat, lon)`, which returns 0..1 of the frame's width/height.

export interface LakeShape {
  key: string;
  maskUrl: string;
  z: number;
  x0: number;
  y0: number;
  W: number;
  H: number;
}

const shapes = new Map<string, Promise<LakeShape | null>>();

export function loadLakeShape(lakeId: string): Promise<LakeShape | null> {
  let promise = shapes.get(lakeId);
  if (!promise) {
    const key = RELIEF_LAKES[lakeId];
    const base = `${import.meta.env.BASE_URL}hero/data/${key}`;
    promise = key
      ? fetch(`${base}.json`)
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => (d ? { key, maskUrl: `${base}-mask.png`, z: d.z, x0: d.x0, y0: d.y0, W: d.W, H: d.H } : null))
          .catch(() => null)
      : Promise.resolve(null);
    shapes.set(lakeId, promise);
  }
  return promise;
}

export function useLakeShape(lakeId: string): LakeShape | null {
  const [shape, setShape] = useState<LakeShape | null>(null);
  useEffect(() => {
    let live = true;
    void loadLakeShape(lakeId).then((s) => live && setShape(s));
    return () => {
      live = false;
    };
  }, [lakeId]);
  return shape;
}

/** A position on the shape's frame, 0..1 across (x) and down (y). */
export function project(shape: LakeShape, lat: number, lon: number): { x: number; y: number } {
  const world = 256 * 2 ** shape.z;
  const px = ((lon + 180) / 360) * world - shape.x0;
  const s = Math.sin((lat * Math.PI) / 180);
  const py = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * world - shape.y0;
  return { x: px / shape.W, y: py / shape.H };
}

/** CSS for an element that should show the lake's water in its background colour. Keep the element at the frame's aspect ratio (W / H). */
export function lakeMaskStyle(shape: LakeShape): React.CSSProperties {
  const image = `url("${shape.maskUrl}")`;
  return {
    aspectRatio: `${shape.W} / ${shape.H}`,
    maskImage: image,
    WebkitMaskImage: image,
    maskMode: 'luminance',
    maskSize: '100% 100%',
    WebkitMaskSize: '100% 100%',
    maskRepeat: 'no-repeat',
    WebkitMaskRepeat: 'no-repeat',
  } as React.CSSProperties;
}

/** The twelve lakes in the site's order (filled from the directory). Day photo: lakePhoto(id); evening: lakePhoto(id, true). */
export const LAKE_LIST = LAKES;
export const lakePhoto = (lakeId: string, evening = false) => `${import.meta.env.BASE_URL}lakes/${lakeId}${evening ? '-dark' : ''}.jpg`;
