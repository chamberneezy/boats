// The real data behind "A scroll journey": every Brunnen -> Flüelen trip of a published day on
// Lake Lucerne, and the one trip the scene rides (the one calling at the most piers, the latest of
// those), with its real times and straight-line distances pier to pier. Nothing here is invented.
import type { DayTrip, LakeDay, LakeShape } from '../kit';
import { project } from '../kit';

export const LAKE = 'lake-lucerne';
export const FROM_NAME = 'Brunnen';
export const TO_NAME = 'Flüelen';

export interface JourneyStop {
  id: string;
  name: string;
  lat: number;
  lon: number;
  time: number; // minutes after midnight: departure at the first pier, arrival elsewhere
  km: number; // straight lines pier to pier from the first pier
}

export interface Leg {
  trip: DayTrip;
  dep: number;
  arr: number;
  between: number; // piers on the way
  stops: JourneyStop[];
}

export interface Journey {
  date: string;
  leg: Leg;
  stops: JourneyStop[];
  t0: number;
  t1: number;
  km: number;
  isLast: boolean; // the day's last direct boat
  onlyAllPiers: boolean; // the only trip that day calling at this many piers
  count: number; // direct trips that day
}

const R = 6371;
function haversine(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Every direct trip from Brunnen to Flüelen that day, by departure. */
export function legsOf(day: LakeDay | null): Leg[] {
  if (!day) return [];
  const byId = new Map(day.stops.map((stop) => [stop.id, stop]));
  const from = day.stops.find((stop) => stop.name === FROM_NAME);
  const to = day.stops.find((stop) => stop.name === TO_NAME);
  if (!from || !to) return [];
  const legs: Leg[] = [];
  for (const trip of day.trips) {
    const a = trip.calls.findIndex((call) => call.stopId === from.id);
    const z = trip.calls.findIndex((call, i) => i > a && call.stopId === to.id);
    if (a < 0 || z < 0) continue;
    let km = 0;
    const stops: JourneyStop[] = [];
    trip.calls.slice(a, z + 1).forEach((call, i) => {
      const stop = byId.get(call.stopId);
      if (!stop) return;
      if (stops.length) km += haversine(stops[stops.length - 1], stop);
      stops.push({ id: stop.id, name: stop.name, lat: stop.lat, lon: stop.lon, time: i === 0 ? call.dep : call.arr, km });
    });
    legs.push({ trip, dep: trip.calls[a].dep, arr: trip.calls[z].arr, between: z - a - 1, stops });
  }
  return legs.sort((x, y) => x.dep - y.dep);
}

/** The trip the scene rides: the most piers on the way, the latest of those. */
export function journeyOf(day: LakeDay | null): Journey | null {
  const legs = legsOf(day);
  if (!day || !legs.length) return null;
  const most = Math.max(...legs.map((leg) => leg.between));
  const withMost = legs.filter((leg) => leg.between === most);
  const leg = withMost[withMost.length - 1];
  const stops = leg.stops;
  return {
    date: day.date,
    leg,
    stops,
    t0: stops[0].time,
    t1: stops[stops.length - 1].time,
    km: stops[stops.length - 1].km,
    isLast: leg === legs[legs.length - 1],
    onlyAllPiers: withMost.length === 1 && legs.length > 1 && most > 0,
    count: legs.length,
  };
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "Wednesday 14 July 2027" (or short: "Wed 14 Jul 2027"). */
export function longDate(iso: string, short = false): string {
  const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
  const day = DAYS[d.getUTCDay()];
  const month = MONTHS[d.getUTCMonth()];
  return short ? `${day.slice(0, 3)} ${d.getUTCDate()} ${month.slice(0, 3)} ${d.getUTCFullYear()}` : `${day} ${d.getUTCDate()} ${month} ${d.getUTCFullYear()}`;
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
export const countWord = (n: number) => WORDS[n] ?? String(n);

/** The minimap: the trip's piers on the lake's true shape, cropped around the route. */
export interface MiniMap {
  view: { x: number; y: number; w: number; h: number }; // in the shape frame's pixels
  points: { x: number; y: number }[];
}

export function miniMapOf(shape: LakeShape | null, stops: JourneyStop[], aspect: number): MiniMap | null {
  if (!shape || stops.length < 2) return null;
  const points = stops.map((stop) => {
    const p = project(shape, stop.lat, stop.lon);
    return { x: p.x * shape.W, y: p.y * shape.H };
  });
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  let x0 = Math.min(...xs);
  let x1 = Math.max(...xs);
  let y0 = Math.min(...ys);
  let y1 = Math.max(...ys);
  const pad = Math.max(x1 - x0, y1 - y0) * 0.14;
  x0 -= pad;
  x1 += pad;
  y0 -= pad;
  y1 += pad;
  let w = x1 - x0;
  let h = y1 - y0;
  if (w / h < aspect) {
    const nw = h * aspect;
    x0 -= (nw - w) / 2;
    w = nw;
  } else {
    const nh = w / aspect;
    y0 -= (nh - h) / 2;
    h = nh;
  }
  return { view: { x: x0, y: y0, w, h }, points };
}
