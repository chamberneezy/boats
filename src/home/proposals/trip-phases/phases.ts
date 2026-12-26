// The four phases and where the trip stands in each: shared by the phone and the page.
import { hhmm } from '../kit';
import type { PhaseModel, TripStop } from './model';

export const PHASES = [
  { label: 'Before you go', title: 'Before you go.' },
  { label: 'At the pier', title: 'At the pier.' },
  { label: 'On board', title: 'On board.' },
  { label: 'After the last boat', title: 'After the last boat.' },
] as const;

/** Where the phase's clock stands at `p`, and where the boat is. */
export function phaseState(m: PhaseModel, phase: number, p: number) {
  const first = m.stops[0];
  const last = m.stops[m.stops.length - 1];
  const dep = first.dep;
  const arr = last.arr;
  const lastVitznau = m.vitznauDeps.length ? m.vitznauDeps[m.vitznauDeps.length - 1].at : arr;
  let clock = dep - 32;
  if (phase === 1) clock = dep - 7 + Math.min(6, Math.floor(p * 7));
  if (phase === 2) clock = dep + p * (arr - dep);
  if (phase === 3) clock = Math.min(1439, lastVitznau + 30);
  const at = phase === 2 ? clock : phase === 3 ? arr + 1 : dep;
  const pos = where(m.stops, at);
  const next = m.stops.find((s) => s.arr > at) ?? last;
  const place = phase === 0 ? first.name : phase === 1 ? `${first.name}${m.platform ? ` · Pier ${m.platform}` : ''}` : phase === 3 ? `${last.name} · ${hhmm(clock)}` : pos.at ? `At ${pos.at}` : `Between ${pos.between}`;
  const readout = `${pos.lat.toFixed(4)}° N · ${pos.lon.toFixed(4)}° E · ${place}`;
  return { clock, dep, arr, at, pos, next, readout, lastVitznau };
}

export function where(stops: TripStop[], t: number): { lat: number; lon: number; i: number; f: number; at?: string; between?: string } {
  const first = stops[0];
  if (t <= first.dep) return { lat: first.lat, lon: first.lon, i: 0, f: 0, at: first.name };
  for (let k = 0; k < stops.length; k++) {
    const s = stops[k];
    if (t >= s.arr && t <= s.dep) return { lat: s.lat, lon: s.lon, i: k, f: 0, at: s.name };
    const n = stops[k + 1];
    if (n && t > s.dep && t < n.arr) {
      const f = (t - s.dep) / (n.arr - s.dep);
      return { lat: s.lat + (n.lat - s.lat) * f, lon: s.lon + (n.lon - s.lon) * f, i: k, f, between: `${s.name} and ${n.name}` };
    }
  }
  const last = stops[stops.length - 1];
  return { lat: last.lat, lon: last.lon, i: stops.length - 1, f: 0, at: last.name };
}

