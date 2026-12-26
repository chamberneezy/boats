// "Only by boat": the places, and the timetable questions each card asks. Every time shown comes
// from the lake's published package (through the proposals' kit); the facts are checked ones only.
import { useEffect, useState } from 'react';
import type { SearchIndex } from '../../../timetable/search';
import { dayOf, departuresFrom, positionAt, project, todayInSwitzerland, type DayTrip, type LakeDay, type LakeShape } from '../kit';

export interface Place {
  /** The pier riders pick in the search (its directory id). */
  pierId: string;
  pierName: string;
  lakeId: string;
  lakeName: string;
  title: string;
  fact: string;
  source?: string;
  stat?: { value: string; caption: string };
  /** A photo that really shows this place, with its honest caption; else the card is a map. */
  photo?: { src: string; alt: string; caption: string };
  tone: 'chalk' | 'deep' | 'white' | 'page';
}

const BASE = import.meta.env.BASE_URL;

// Checked 2026-12-26: every pier is in the directory and in its lake's package. Photos: only where
// the file shows the place itself (Chillon, St. Peter's Island from Ligerz, the Brissago Islands) or
// is labelled as the lake (Lake Brienz); everywhere else the card is the lake's true shape.
export const PLACES: Place[] = [
  {
    pierId: '8508471',
    pierName: 'Rütli',
    lakeId: 'lake-lucerne',
    lakeName: 'Lake Lucerne',
    title: 'The Rütli',
    fact: 'The meadow where the Swiss founding oath is set, reached by boat or on foot from Seelisberg. On 25 July 1940 General Guisan called the army’s commanders here for his Rütli report.',
    source: 'Sources: Wikipedia, Rütli; Rütlirapport',
    stat: { value: '1940', caption: 'the Rütli report' },
    tone: 'chalk',
  },
  {
    pierId: '8508379',
    pierName: 'Iseltwald',
    lakeId: 'lake-brienz',
    lakeName: 'Lake Brienz',
    title: 'Iseltwald',
    fact: 'A small wooden jetty in the village was a set of the K-drama “Crash Landing on You”. So many came to stand on it that since 2023 a turnstile asks a fee first.',
    stat: { value: 'CHF 5', caption: 'to step onto the jetty' },
    photo: { src: `${BASE}lakes/lake-brienz.jpg`, alt: 'Lake Brienz from the mountains above, turquoise between steep wooded slopes', caption: 'Photo: Lake Brienz' },
    tone: 'deep',
  },
  {
    pierId: '8508464',
    pierName: 'Vitznau',
    lakeId: 'lake-lucerne',
    lakeName: 'Lake Lucerne',
    title: 'Vitznau, foot of the Rigi',
    fact: 'Europe’s first mountain railway climbs the Rigi from beside Vitznau’s pier. It opened on 21 May 1871.',
    source: 'Source: Rigi Railways, history',
    stat: { value: '1871', caption: 'the railway opens' },
    tone: 'white',
  },
  {
    pierId: '8501234',
    pierName: 'Chillon',
    lakeId: 'lake-geneva',
    lakeName: 'Lake Geneva',
    title: 'Château de Chillon',
    fact: 'A castle on a rock in the lake. West of it the Lavaux vineyard terraces run along the shore towards Lausanne, a UNESCO World Heritage site since 2007.',
    source: 'Source: UNESCO, Lavaux',
    stat: { value: '30 km', caption: 'of Lavaux terraces, about' },
    photo: { src: `${BASE}lakes/lake-geneva-dark.jpg`, alt: 'Château de Chillon on its rock in Lake Geneva at dusk', caption: 'Photo: Château de Chillon' },
    tone: 'page',
  },
  {
    pierId: '8503668',
    pierName: 'Ufenau',
    lakeId: 'lake-zurich',
    lakeName: 'Lake Zurich',
    title: 'Ufenau',
    fact: 'An island with no bridge, owned by Einsiedeln Abbey since 965. Two old churches, a restaurant, meadows, and a pier.',
    source: 'Source: Wikipedia, Ufenau',
    stat: { value: '965', caption: 'given to Einsiedeln Abbey' },
    tone: 'deep',
  },
  {
    pierId: '8504376',
    pierName: 'St. Petersinsel Nord',
    lakeId: 'lake-biel',
    lakeName: 'Lake Biel',
    title: 'St. Peter’s Island',
    fact: 'Rousseau lived here for a few weeks in 1765 and later called them the happiest of his life; his room can still be seen. On foot it is a causeway walk from Erlach; the boat lands at the north end.',
    source: 'Source: Rousseau, Reveries of the Solitary Walker, fifth walk',
    stat: { value: '1765', caption: 'Rousseau’s weeks on the island' },
    photo: { src: `${BASE}lakes/lake-biel.jpg`, alt: 'Autumn vineyards above Ligerz church, with St. Peter’s Island across Lake Biel', caption: 'Photo: St. Peter’s Island from Ligerz' },
    tone: 'chalk',
  },
  {
    pierId: '8505551',
    pierName: 'Gandria',
    lakeId: 'lake-lugano',
    lakeName: 'Lake Lugano',
    title: 'Gandria',
    fact: 'Stone houses and stairways down to the water. Cars stay on the road above; walkers come along the Olive Path from Castagnola, and the boat calls at the pier below.',
    tone: 'white',
  },
  {
    pierId: '8505577',
    pierName: 'Isole di Brissago',
    lakeId: 'lake-maggiore',
    lakeName: 'Lake Maggiore',
    title: 'The Brissago Islands',
    fact: 'Two islands off Brissago. The larger one is a botanical garden of plants from warm climates around the world, and there is no other way over than by boat.',
    source: 'Source: Wikipedia, Brissago Islands',
    stat: { value: '2', caption: 'islands, one garden' },
    photo: { src: `${BASE}lakes/lake-maggiore.jpg`, alt: 'The two Brissago Islands, wooded, in Lake Maggiore', caption: 'Photo: the Brissago Islands' },
    tone: 'deep',
  },
];

// ---- dates --------------------------------------------------------------------------------------

const DAY_MS = 86_400_000;
const parse = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (date: string, days: number) => iso(parse(date) + days * DAY_MS);

/** "Sunday 27 December", with the year when it isn't this year's; "Tomorrow, …" for the next day. */
export function dayName(date: string, today: string, withTomorrow = true): string {
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  const text = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }), timeZone: 'UTC' }).format(new Date(parse(date)));
  return withTomorrow && date === addDays(today, 1) ? `Tomorrow, ${text}` : text;
}

export const fullDay = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(parse(date)));

/** Today in Switzerland, refreshed when the date turns over while the page is open. */
export function useToday(): string {
  const [today, setToday] = useState(todayInSwitzerland);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(todayInSwitzerland()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return today;
}

// ---- timetable questions ------------------------------------------------------------------------

export const stopNames = (day: LakeDay) => new Map(day.stops.map((stop) => [stop.id, stop.name]));
export const lastStopName = (day: LakeDay, trip: DayTrip) => stopNames(day).get(trip.calls[trip.calls.length - 1].stopId) ?? trip.headsign;

function runs(index: SearchIndex, service: number, dayIndex: number) {
  const bits = index.serviceBits[service];
  return dayIndex >= 0 && dayIndex >> 3 < bits.length && ((bits[dayIndex >> 3] >> (dayIndex & 7)) & 1) === 1;
}

/**
 * The first day after `after` on which some trip leaves `stopId` (towards another pier), within the
 * package; that day, loaded. Null when the published timetable has none.
 */
export function nextDayFrom(index: SearchIndex, stopId: string, after: string, towards?: string): LakeDay | null {
  const pkg = index.pkg;
  const stopIndex = pkg.stops.findIndex((stop) => stop.id === stopId);
  const toIndex = towards ? pkg.stops.findIndex((stop) => stop.id === towards) : -1;
  if (stopIndex < 0 || (towards && toIndex < 0)) return null;
  const services = new Set<number>();
  for (const trip of pkg.trips) {
    const at = trip.stops.findIndex(([stop]) => stop === stopIndex);
    if (at < 0 || at === trip.stops.length - 1) continue;
    if (towards && !trip.stops.slice(at + 1).some(([stop]) => stop === toIndex)) continue;
    services.add(trip.service);
  }
  if (!services.size) return null;
  const start = Math.round((parse(after) - parse(pkg.validFrom)) / DAY_MS) + 1;
  const end = Math.round((parse(pkg.validUntil) - parse(pkg.validFrom)) / DAY_MS);
  for (let day = Math.max(0, start); day <= end; day++) {
    for (const service of services) {
      if (runs(index, service, day)) return dayOf(index, iso(parse(pkg.validFrom) + day * DAY_MS));
    }
  }
  return null;
}

/** Trips of a day that leave `from` at or after `minute` and later call at `to`, with their ride. */
export function directTrips(day: LakeDay, from: string, to: string, minute: number) {
  const out: { trip: DayTrip; at: number; ride: number }[] = [];
  for (const trip of day.trips) {
    const i = trip.calls.findIndex((call) => call.stopId === from);
    if (i < 0) continue;
    const j = trip.calls.findIndex((call, k) => k > i && call.stopId === to);
    if (j < 0 || trip.calls[i].dep < minute) continue;
    out.push({ trip, at: trip.calls[i].dep, ride: trip.calls[j].arr - trip.calls[i].dep });
  }
  return out.sort((a, b) => a.at - b.at || a.ride - b.ride);
}

export interface Boat {
  id: string;
  x: number;
  y: number;
  /** Still calls at the card's pier later on this trip. */
  heading: boolean;
}

/** Every boat on the lake at `minute` (fractional), placed on the shape's frame. Straight lines between piers. */
export function boatsAt(day: LakeDay, shape: LakeShape, minute: number, stopId: string): Boat[] {
  const where = new Map(day.stops.map((stop) => [stop.id, stop]));
  const boats: Boat[] = [];
  for (const trip of day.trips) {
    const pos = positionAt(trip, minute);
    if (!pos) continue;
    const a = where.get(pos.from);
    const b = where.get(pos.to);
    if (!a || !b) continue;
    const p = project(shape, a.lat + (b.lat - a.lat) * pos.t, a.lon + (b.lon - a.lon) * pos.t);
    const heading = trip.calls.some((call) => call.stopId === stopId && call.arr >= minute);
    boats.push({ id: trip.id, x: p.x, y: p.y, heading });
  }
  return boats;
}

export interface Focus {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The piers' box on the shape's frame, padded, and widened or heightened into [minAspect, maxAspect]. */
export function focusOn(shape: LakeShape, points: { lat: number; lon: number }[], minAspect: number, maxAspect: number, minSpan = 0): Focus {
  if (!points.length) return { x0: 0, y0: 0, x1: 1, y1: 1 };
  const xy = points.map((p) => project(shape, p.lat, p.lon));
  let x0 = Math.min(...xy.map((p) => p.x));
  let x1 = Math.max(...xy.map((p) => p.x));
  let y0 = Math.min(...xy.map((p) => p.y));
  let y1 = Math.max(...xy.map((p) => p.y));
  const pad = 0.09 * Math.max((x1 - x0) * shape.W, (y1 - y0) * shape.H);
  x0 -= pad / shape.W;
  x1 += pad / shape.W;
  y0 -= pad / shape.H;
  y1 += pad / shape.H;
  // Never closer than minSpan of the frame, so a lake with few piers today still reads as the lake.
  if (x1 - x0 < minSpan) [x0, x1] = [(x0 + x1 - minSpan) / 2, (x0 + x1 + minSpan) / 2];
  if (y1 - y0 < minSpan) [y0, y1] = [(y0 + y1 - minSpan) / 2, (y0 + y1 + minSpan) / 2];
  const aspect = ((x1 - x0) * shape.W) / ((y1 - y0) * shape.H);
  if (aspect < minAspect) {
    const grow = (((y1 - y0) * shape.H * minAspect) / shape.W - (x1 - x0)) / 2;
    x0 -= grow;
    x1 += grow;
  } else if (aspect > maxAspect) {
    const grow = (((x1 - x0) * shape.W) / maxAspect / shape.H - (y1 - y0)) / 2;
    y0 -= grow;
    y1 += grow;
  }
  // Keep inside the frame, shifting rather than squeezing where possible.
  const fit = (a: number, b: number): [number, number] => {
    const span = Math.min(1, b - a);
    const start = Math.min(Math.max(0, a), 1 - span);
    return [start, start + span];
  };
  [x0, x1] = fit(x0, x1);
  [y0, y1] = fit(y0, y1);
  return { x0, y0, x1, y1 };
}


export { departuresFrom };
