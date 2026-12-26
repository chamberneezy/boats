// How far one boat takes you from a pier on a real day: for every trip calling at the pier, each
// later call is reached in (arrival there - departure from the pier) minutes, without a change.
// The shortest per pier wins. Pure: everything comes from the kit's LakeDay.
import type { DayTrip, LakeDay } from '../kit';

export interface PierReach {
  stopId: string;
  ride: number; // minutes on the fastest direct boat
  dep: number; // that boat's departure from the start, minutes after midnight
  boats: number; // how many departures from the start reach this pier directly that day
}

/** A stretch of water a fastest boat covers, from one call to the next; `t` = minutes from the start when it gets to `to`. */
export interface ReachEdge {
  from: string;
  to: string;
  t: number;
}

export interface Reach {
  start: string;
  piers: PierReach[]; // sorted by ride, shortest first
  edges: ReachEdge[]; // sorted by t
  departures: number[]; // every departure minute from the start that day (unique, sorted)
}

export function reachFrom(day: LakeDay, start: string): Reach {
  const best = new Map<string, { ride: number; dep: number; trip: DayTrip; p: number; q: number }>();
  const boats = new Map<string, Set<string>>();
  const departures = new Set<number>();
  for (const trip of day.trips) {
    const calls = trip.calls;
    for (let p = 0; p < calls.length - 1; p++) {
      if (calls[p].stopId !== start) continue;
      const dep = calls[p].dep;
      departures.add(dep);
      for (let q = p + 1; q < calls.length; q++) {
        const stopId = calls[q].stopId;
        if (stopId === start) break; // back at the start: the later departure is counted on its own
        const ride = calls[q].arr - dep;
        if (ride <= 0) continue;
        const known = best.get(stopId);
        if (!known || ride < known.ride || (ride === known.ride && dep < known.dep)) best.set(stopId, { ride, dep, trip, p, q });
        let set = boats.get(stopId);
        if (!set) boats.set(stopId, (set = new Set()));
        set.add(`${trip.id}@${p}`);
      }
    }
  }
  const edgeMap = new Map<string, ReachEdge>();
  for (const { trip, p, q, dep } of best.values()) {
    for (let i = p; i < q; i++) {
      const from = trip.calls[i].stopId;
      const to = trip.calls[i + 1].stopId;
      const t = trip.calls[i + 1].arr - dep;
      const key = `${from}>${to}`;
      const known = edgeMap.get(key);
      if (!known || t < known.t) edgeMap.set(key, { from, to, t });
    }
  }
  const piers = [...best.entries()]
    .map(([stopId, b]) => ({ stopId, ride: b.ride, dep: b.dep, boats: boats.get(stopId)?.size ?? 1 }))
    .sort((a, b) => a.ride - b.ride);
  const edges = [...edgeMap.values()].sort((a, b) => a.t - b.t);
  return { start, piers, edges, departures: [...departures].sort((a, b) => a - b) };
}

/** Direct trips from `from` to `to` that day: their departure minutes and the fastest ride. */
export function directTrips(day: LakeDay, from: string, to: string): { deps: number[]; fastest: number | null } {
  const deps: number[] = [];
  let fastest: number | null = null;
  for (const trip of day.trips) {
    const calls = trip.calls;
    for (let p = 0; p < calls.length - 1; p++) {
      if (calls[p].stopId !== from) continue;
      for (let q = p + 1; q < calls.length; q++) {
        if (calls[q].stopId === from) break;
        if (calls[q].stopId !== to) continue;
        const ride = calls[q].arr - calls[p].dep;
        deps.push(calls[p].dep);
        if (fastest === null || ride < fastest) fastest = ride;
        break;
      }
    }
  }
  return { deps: [...new Set(deps)].sort((a, b) => a - b), fastest };
}

/** "39 min", "2 h", "2 h 43 min". */
export const duration = (minutes: number) =>
  minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`;

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "Wednesday 14 July 2027" from YYYY-MM-DD. */
export function longDate(iso: string): string {
  const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
  return `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
/** "14 July" from YYYY-MM-DD. */
export const shortDate = (iso: string) => `${+iso.slice(8, 10)} ${MONTHS[+iso.slice(5, 7) - 1]}`;
export const monthOf = (iso: string) => MONTHS[+iso.slice(5, 7) - 1];
