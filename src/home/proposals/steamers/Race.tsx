// "Race the timetable to Flüelen": a real Luzern -> Flüelen trip of the summer day, from Lake
// Lucerne's published package, against your steamer, which calls at the same piers without stopping
// at the telegraph's speed. The lake is its true OpenStreetMap shape; distances are straight lines.
import { useEffect, useMemo, useRef, useState } from 'react';
import { hhmm, lakeMaskStyle, project, useLakeDay, useLakeShape, type DayStop, type LakeDay } from '../kit';
import { searchHref } from '../../data';
import { findPierInLake } from '../../../piers';
import { routePagePath } from '../../../places';
import { duration, longDate, weekdayOf } from './data';
import { useActive, useLoop, usePhone, useReducedMotion } from './hooks';

const LAKE = 'lake-lucerne';
const FROM = '8508492'; // Luzern
const TO = '8508476'; // Flüelen
const SIM_PER_SECOND = 12; // timetable minutes per second of the race
const HOLD_SECONDS = 3;

interface Leg {
  stop: DayStop;
  arr: number;
  dep: number;
  km: number; // straight-line distance from Luzern along the piers
}

function km(a: DayStop, b: DayStop): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** The first Luzern -> Flüelen trip leaving at 09:00 or later (else the first of the day). */
function pickTrip(day: LakeDay): Leg[] | null {
  const byId = new Map(day.stops.map((s) => [s.id, s]));
  const runs = day.trips
    .map((trip) => {
      const i = trip.calls.findIndex((c) => c.stopId === FROM);
      const j = trip.calls.findIndex((c, k) => k > i && c.stopId === TO);
      return i >= 0 && j > i ? trip.calls.slice(i, j + 1) : null;
    })
    .filter((calls): calls is NonNullable<typeof calls> => calls !== null)
    .sort((a, b) => a[0].dep - b[0].dep);
  const calls = runs.find((c) => c[0].dep >= 540) ?? runs[0];
  if (!calls) return null;
  let total = 0;
  const legs: Leg[] = [];
  for (let i = 0; i < calls.length; i++) {
    const stop = byId.get(calls[i].stopId);
    if (!stop) return null;
    if (i > 0) total += km(legs[i - 1].stop, stop);
    legs.push({ stop, arr: calls[i].arr, dep: calls[i].dep, km: total });
  }
  return legs;
}

function along(legs: Leg[], dist: number): { lat: number; lon: number; seg: number } {
  for (let i = 0; i < legs.length - 1; i++) {
    if (dist <= legs[i + 1].km) {
      const f = (dist - legs[i].km) / (legs[i + 1].km - legs[i].km || 1);
      return { lat: legs[i].stop.lat + f * (legs[i + 1].stop.lat - legs[i].stop.lat), lon: legs[i].stop.lon + f * (legs[i + 1].stop.lon - legs[i].stop.lon), seg: i };
    }
  }
  const last = legs[legs.length - 1];
  return { lat: last.stop.lat, lon: last.stop.lon, seg: legs.length - 1 };
}

function timetableAt(legs: Leg[], clock: number): { lat: number; lon: number; text: string } {
  const first = legs[0];
  const last = legs[legs.length - 1];
  if (clock <= first.dep) return { lat: first.stop.lat, lon: first.stop.lon, text: `Leaving ${first.stop.name} at ${hhmm(first.dep)}` };
  if (clock >= last.arr) return { lat: last.stop.lat, lon: last.stop.lon, text: `Arrived in ${last.stop.name} at ${hhmm(last.arr)}` };
  for (let i = 1; i < legs.length; i++) {
    const a = legs[i - 1];
    const b = legs[i];
    if (clock < b.arr) {
      const f = (clock - a.dep) / Math.max(1, b.arr - a.dep);
      return { lat: a.stop.lat + f * (b.stop.lat - a.stop.lat), lon: a.stop.lon + f * (b.stop.lon - a.stop.lon), text: `Between ${a.stop.name} and ${b.stop.name}` };
    }
    if (clock <= b.dep) return { lat: b.stop.lat, lon: b.stop.lon, text: `At ${b.stop.name}, ${hhmm(b.arr)}` };
  }
  return { lat: last.stop.lat, lon: last.stop.lon, text: `Arrived in ${last.stop.name}` };
}

export function Race({ v }: { v: number }) {
  const summer = useLakeDay(LAKE, 'summer');
  const winter = useLakeDay(LAKE, 'winter');
  const shape = useLakeShape(LAKE);
  const reduce = useReducedMotion();
  const phone = usePhone();
  const legs = useMemo(() => (summer ? pickTrip(summer) : null), [summer]);

  // No data after a while: hide the race rather than show a skeleton for ever.
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (summer && shape) return;
    const t = window.setTimeout(() => setGaveUp(true), 15000);
    return () => window.clearTimeout(t);
  }, [summer, shape]);

  const [ref, active, seen] = useActive<HTMLDivElement>();
  const [playing, setPlaying] = useState(true);
  const race = useRef({ clock: 0, youKm: 0, hold: 0, started: false });
  const [, setFrame] = useState(0);

  const start = legs ? legs[0].dep : 0;
  const end = legs ? legs[legs.length - 1].arr : 0;
  const total = legs ? legs[legs.length - 1].km : 0;

  // Start from Luzern the first time the race is on screen.
  useEffect(() => {
    if (legs && seen && !race.current.started) {
      race.current = { clock: start, youKm: 0, hold: 0, started: true };
      setFrame((f) => f + 1);
    }
  }, [legs, seen, start]);

  useLoop(Boolean(legs) && active && playing && !reduce, (dt) => {
    const r = race.current;
    if (!r.started) return;
    const youEnd = v > 0 ? start + (total / v) * 60 : Infinity;
    const finish = Math.max(end, Math.min(youEnd, end + 120));
    if (r.clock < finish) {
      const step = Math.min(dt * SIM_PER_SECOND, finish - r.clock);
      r.clock += step;
      r.youKm = Math.min(total, r.youKm + (v * step) / 60);
    } else {
      r.hold += dt;
      if (r.hold > HOLD_SECONDS) race.current = { clock: start, youKm: 0, hold: 0, started: true };
    }
    setFrame((f) => (f + 1) % 1e6);
  });

  if (gaveUp && (!legs || !shape)) return null;
  if (summer && !legs) return null; // the package has no such trip that day

  // Reduced motion: the settled end of the race at the chosen speed.
  const clock = reduce ? Math.max(end, v > 0 ? Math.min(start + (total / v) * 60, end + 120) : end) : race.current.started ? race.current.clock : start;
  const youKm = reduce ? (v > 0 ? Math.min(total, (v * (clock - start)) / 60) : 0) : race.current.youKm;

  const ready = legs && shape && summer;
  const youArr = v > 0 ? start + (total / v) * 60 : null;
  const you = legs ? along(legs, youKm) : null;
  const youDone = legs ? youKm >= total - 1e-6 : false;
  const youNow = !legs
    ? ''
    : youDone
      ? `Arrived in ${legs[legs.length - 1].stop.name} at ${hhmm(youArr!)}`
      : v === 0
        ? youKm === 0
          ? `Engine stopped, still in ${legs[0].stop.name}`
          : `Engine stopped after ${legs[you!.seg].stop.name}`
        : youKm === 0
          ? `Leaving ${legs[0].stop.name}`
          : `Past ${legs[you!.seg].stop.name}`;
  const youSum =
    youArr === null || !legs
      ? 'With the engine stopped it never arrives.'
      : `${duration(youArr - start)}, arriving ${hhmm(youArr)}${youArr < end - 0.5 ? `, ${Math.round(end - youArr)} min before the timetable` : youArr > end + 0.5 ? `, ${Math.round(youArr - end)} min after it` : ''}`;
  const tt = legs ? timetableAt(legs, clock) : null;

  const fromPier = findPierInLake(LAKE, FROM);
  const toPier = findPierInLake(LAKE, TO);

  return (
    <div ref={ref} className="mt-20 md:mt-[120px]">
      <h3 className="pp-steamers-k pp-steamers-h2 m-0 max-w-[900px] font-semibold">Race the timetable to Flüelen.</h3>
      {legs && summer ? (
        <p className="mt-5 max-w-[820px] text-[18px] leading-[1.6] md:text-[20px]">
          Your steamer calls at the same piers without stopping, at the telegraph’s speed. The other boat is the real {hhmm(legs[0].dep)} from {legs[0].stop.name} on {longDate(summer.date)}, summer timetable, with its {legs.length - 2} stops on the way. Distances are straight lines between the piers ({total.toLocaleString('en-GB', { maximumFractionDigits: 1 })} km in all), so the real course is a little longer.
        </p>
      ) : (
        <div className="mt-5 max-w-[820px]" aria-hidden="true">
          <div className="pp-steamers-skel h-5 w-full" />
          <div className="pp-steamers-skel mt-3 h-5 w-4/5" />
          <div className="pp-steamers-skel mt-3 h-5 w-2/3" />
        </div>
      )}
      <div className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-10">
        {ready ? <RaceMap legs={legs} day={summer} shape={shape} you={you!} tt={tt!} youKm={youKm} phone={phone} label={`Map of Lake Lucerne with the trip from Luzern to Flüelen. Race clock ${hhmm(clock)}. Your steamer: ${youNow}. Timetable: ${tt!.text}.`} /> : <div className="pp-steamers-panel pp-steamers-skel aspect-[4/3]" aria-hidden="true" />}
        <div>
          <div className="pp-steamers-ey text-[#A9CFDA]">Race clock</div>
          <div className="pp-steamers-k mt-1.5 text-[80px] font-semibold leading-none tracking-[-0.02em] md:text-[104px]">{legs ? hhmm(Math.floor(clock)) : '--:--'}</div>
          <div className="mt-7 flex gap-3.5 border-t border-chalk/18 pt-4">
            <span className="mt-1 h-[18px] w-[18px] flex-none rounded-[5px] bg-chalk" aria-hidden="true" />
            <div>
              <div className="pp-steamers-k text-[19px] font-medium">Your steamer, {v.toFixed(1)} km/h, nonstop</div>
              <div className="mt-1 text-[17px] text-chalk/85">{youNow}</div>
              <div className="mt-1 text-[15px] text-chalk/70">{legs ? youSum : ''}</div>
            </div>
          </div>
          <div className="mt-4 flex gap-3.5 border-t border-chalk/18 pt-4">
            <span className="mt-1 h-[18px] w-[18px] flex-none rounded-full bg-[#A9CFDA]" aria-hidden="true" />
            <div>
              <div className="pp-steamers-k text-[19px] font-medium">The {legs ? hhmm(legs[0].dep) : ''} in the timetable</div>
              <div className="mt-1 text-[17px] text-chalk/85">{tt?.text}</div>
              <div className="mt-1 text-[15px] text-chalk/70">{legs ? `${duration(end - start)}, arriving ${hhmm(end)}` : ''}</div>
            </div>
          </div>
          {!reduce && (
            <div className="mt-6 flex flex-wrap gap-2.5">
              <button type="button" className="pp-steamers-ghost pp-steamers-ghost-dark" onClick={() => setPlaying((p) => !p)} aria-pressed={!playing}>
                {playing ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                className="pp-steamers-ghost pp-steamers-ghost-dark"
                onClick={() => {
                  race.current = { clock: start, youKm: 0, hold: 0, started: true };
                  setPlaying(true);
                  setFrame((f) => f + 1);
                }}
              >
                Start again
              </button>
            </div>
          )}
          {summer && winter && summer.trips.length > 0 && winter.trips.length > 0 && (
            <p className="mt-6 text-[15px] leading-[1.55] text-chalk/75">
              On that {weekdayOf(summer.date)}, Lake Lucerne’s timetable has {summer.trips.length} trips. On {longDate(winter.date)} it has {winter.trips.length}.
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
            <a className="pp-steamers-gold" href={searchHref(LAKE, fromPier, toPier)}>
              Search Luzern to Flüelen
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </a>
            <a className="pp-steamers-link-dark" href={routePagePath(FROM, TO)}>
              Every boat from Luzern to Flüelen
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

interface Pt {
  x: number;
  y: number;
}

function RaceMap({
  legs,
  day,
  shape,
  you,
  tt,
  youKm,
  phone,
  label,
}: {
  legs: Leg[];
  day: LakeDay;
  shape: NonNullable<ReturnType<typeof useLakeShape>>;
  you: { lat: number; lon: number; seg: number };
  tt: { lat: number; lon: number };
  youKm: number;
  phone: boolean;
  label: string;
}) {
  // Crop the relief frame (which also holds parts of Lake Zug and Lake Sarnen) to the day's piers.
  const frame = useMemo(() => {
    const pts = day.stops.map((s) => project(shape, s.lat, s.lon));
    const xs = pts.map((p) => p.x * shape.W);
    const ys = pts.map((p) => p.y * shape.H);
    const pad = 0.05 * Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    const x0 = Math.min(...xs) - pad;
    const y0 = Math.min(...ys) - pad;
    return { x0, y0, w: Math.max(...xs) + pad - x0, h: Math.max(...ys) + pad - y0 };
  }, [day, shape]);
  const vbH = (1000 * frame.h) / frame.w;
  const at = (lat: number, lon: number): Pt => {
    const p = project(shape, lat, lon);
    return { x: ((p.x * shape.W - frame.x0) / frame.w) * 1000, y: ((p.y * shape.H - frame.y0) / frame.w) * 1000 };
  };
  const k = phone ? 1.8 : 1; // marks and words read at the same size on a phone
  const fs = 22 * k;

  const route = legs.map((l) => at(l.stop.lat, l.stop.lon));
  const youPt = at(you.lat, you.lon);
  const trail = [...route.slice(0, you.seg + 1), youPt];
  const ttPt = at(tt.lat, tt.lon);

  // Pier names: the ends first, then the rest, each where it overlaps nothing already placed.
  const labels = (() => {
    const placed: { x: number; y: number; w: number; h: number }[] = route.map((p) => ({ x: p.x - 9 * k, y: p.y - 9 * k, w: 18 * k, h: 18 * k }));
    const out: { n: string; x: number; y: number; a: 'start' | 'end' | 'middle' }[] = [];
    const order = [0, legs.length - 1, ...legs.map((_, i) => i).slice(1, -1)];
    for (const i of order) {
      const p = route[i];
      const n = legs[i].stop.name;
      const w = n.length * fs * 0.6;
      const h = fs;
      const gap = 14 * k;
      const tries: { x: number; y: number; a: 'start' | 'end' | 'middle'; box: { x: number; y: number; w: number; h: number } }[] = [
        { x: p.x + gap, y: p.y + fs * 0.35, a: 'start', box: { x: p.x + gap, y: p.y - h * 0.65, w, h } },
        { x: p.x - gap, y: p.y + fs * 0.35, a: 'end', box: { x: p.x - gap - w, y: p.y - h * 0.65, w, h } },
        { x: p.x, y: p.y - gap, a: 'middle', box: { x: p.x - w / 2, y: p.y - gap - h, w, h } },
        { x: p.x, y: p.y + gap + h * 0.8, a: 'middle', box: { x: p.x - w / 2, y: p.y + gap, w, h } },
      ];
      const fits = tries.find(
        (t) => t.box.x >= 0 && t.box.x + t.box.w <= 1000 && t.box.y >= 0 && t.box.y + t.box.h <= vbH && !placed.some((b) => t.box.x < b.x + b.w && t.box.x + t.box.w > b.x && t.box.y < b.y + b.h && t.box.y + t.box.h > b.y),
      );
      if (fits) {
        placed.push(fits.box);
        out.push({ n, x: fits.x, y: fits.y, a: fits.a });
      }
    }
    return out;
  })();

  return (
    <div className="pp-steamers-panel relative overflow-hidden" style={{ aspectRatio: `${frame.w} / ${frame.h}` }}>
      <div
        className="absolute"
        style={{
          ...lakeMaskStyle(shape),
          aspectRatio: 'auto',
          background: 'rgba(74,144,164,.34)',
          width: `${(shape.W / frame.w) * 100}%`,
          height: `${(shape.H / frame.h) * 100}%`,
          left: `${(-frame.x0 / frame.w) * 100}%`,
          top: `${(-frame.y0 / frame.h) * 100}%`,
        }}
      />
      <svg viewBox={`0 0 1000 ${vbH}`} role="img" aria-label={label} className="absolute inset-0 block h-full w-full">
        {day.stops.map((s) => {
          const p = at(s.lat, s.lon);
          return <circle key={s.id} cx={p.x} cy={p.y} r={4 * k} fill="rgba(242,240,233,.35)" />;
        })}
        <polyline points={route.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="rgba(242,240,233,.4)" strokeWidth={3 * k} strokeDasharray={`${2 * k} ${10 * k}`} strokeLinecap="round" />
        <polyline points={trail.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#F2F0E9" strokeWidth={5 * k} strokeLinecap="round" strokeLinejoin="round" />
        {route.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={7 * k} fill="#16384A" stroke={legs[i].km <= youKm + 1e-6 ? '#F2F0E9' : 'rgba(242,240,233,.45)'} strokeWidth={3 * k} />
        ))}
        <g fontFamily="Kanit, sans-serif" fontSize={fs} fill="#F2F0E9">
          {labels.map((l) => (
            <text key={l.n} x={l.x} y={l.y} textAnchor={l.a} opacity="0.92">
              {l.n}
            </text>
          ))}
        </g>
        <circle cx={ttPt.x} cy={ttPt.y} r={14 * k} fill="#A9CFDA" stroke="#16384A" strokeWidth={4 * k} />
        <rect x={youPt.x - 12 * k} y={youPt.y - 12 * k} width={24 * k} height={24 * k} rx={6 * k} fill="#F2F0E9" stroke="#16384A" strokeWidth={4 * k} />
      </svg>
    </div>
  );
}
