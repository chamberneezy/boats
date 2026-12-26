// 1 · How far by boat: pick a pier on the true shape of Lake Lucerne, slide the minutes, and lines
// spread over the water to every pier one boat reaches in that time (the real day's trips).
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router';
import { searchHref } from '../../data';
import { findPierInLake } from '../../../piers';
import { searchFromPath } from '../../../routes';
import { hhmm, project, type LakeDay, type LakeShape } from '../kit';
import { useCountTo, useInView, useMedia, usePageVisible, useReducedMotion } from './hooks';
import { duration, longDate, monthOf, reachFrom } from './reach';
import { lengthOf, pathOf, useWater, type Pt } from './water';

export const LAKE = 'lake-lucerne';
export const LUZERN = '8508492';
// The five piers offered as buttons (Luzern, Weggis, Vitznau, Brunnen, Flüelen); every other pier is
// in the list and on the map.
const STARTS = [LUZERN, '8508463', '8508464', '8508470', '8508476'];
const MIN = 15;
const TICK_MS = 90;
const HOLD_TICKS = 30;
const LIST_CAP = 12;

export type Season = 'summer' | 'winter' | 'today';
export interface Days {
  summer: LakeDay;
  winter: LakeDay;
  today: LakeDay;
}

interface Props {
  days: Days | null;
  failed: boolean;
  shape: LakeShape | null;
  allStops: { id: string; lat: number; lon: number }[];
  season: Season;
  setSeason: (s: Season) => void;
  start: string;
  setStart: (id: string) => void;
}

type Box = [x: number, y: number, w: number, h: number];
const overlaps = (a: Box, b: Box) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];

/** The map's frame (viewBox, in mask pixels) around every pier of the lake, at a fixed aspect so nothing jumps while loading. */
function frameOf(points: Pt[], wide: boolean): Box {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const bw = maxX - minX;
  const bh = maxY - minY;
  // Wide screens keep room bottom left for the controls and top right for the count, as drawn.
  let x0 = minX - bw * (wide ? 0.04 : 0.05);
  const x1 = maxX + bw * (wide ? 0.07 : 0.05);
  let y0 = minY - bh * (wide ? 0.05 : 0.07);
  const y1 = maxY + bh * (wide ? 0.17 : 0.07);
  let w = x1 - x0;
  let h = y1 - y0;
  const aspect = wide ? 1.26 : 1.3;
  if (w / h < aspect) {
    const nw = h * aspect;
    x0 -= (nw - w) / 2;
    w = nw;
  } else {
    const nh = w / aspect;
    y0 -= (nh - h) * (wide ? 0.25 : 0.5);
    h = nh;
  }
  return [x0, y0, w, h];
}

export function HowFar({ days, failed, shape, allStops, season, setSeason, start, setStart }: Props) {
  const reduce = useReducedMotion();
  const visible = usePageVisible();
  const wide = useMedia('(min-width: 1100px)');
  const section = useRef<HTMLElement>(null);
  const inView = useInView(section, { margin: '-80px 0px' });
  const maskId = useId().replace(/:/g, '');

  const day = days ? days[season] : null;
  const reach = useMemo(() => (day ? reachFrom(day, start) : null), [day, start]);
  const maxRide = reach?.piers.length ? reach.piers[reach.piers.length - 1].ride : 0;
  const MAX = Math.max(180, Math.ceil(maxRide / 30) * 30);

  const [n, setN] = useState(MIN);
  const [auto, setAuto] = useState(true);
  const [mode, setMode] = useState<{ kind: 'fresh' | 'slide' | 'auto'; from: number }>({ kind: 'auto', from: MIN });
  const [hover, setHover] = useState<string | null>(null);
  const [allShown, setAllShown] = useState(false);
  const hold = useRef(0);
  const playing = auto && !reduce;
  const minutes = reduce && auto ? 60 : n;

  // The demo: the minutes climb, rest at the top, then the next of the five piers.
  const startRef = useRef(start);
  startRef.current = start;
  useEffect(() => {
    if (!playing || !inView || !visible || !reach) return;
    const timer = window.setInterval(() => {
      setN((value) => {
        if (value < MAX) return value + 1;
        if (++hold.current > HOLD_TICKS) {
          hold.current = 0;
          const at = STARTS.indexOf(startRef.current);
          setStart(STARTS[(at + 1) % STARTS.length]);
          return MIN;
        }
        return value;
      });
      setMode({ kind: 'auto', from: MIN });
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [playing, inView, visible, reach, MAX, setStart]);

  // A new pier or day: the lines mount undrawn, then draw from the start (two frames later).
  const reachKey = `${season}:${start}`;
  const [armedKey, setArmedKey] = useState('');
  useEffect(() => {
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => setArmedKey(reachKey));
    });
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
    };
  }, [reachKey]);
  const armed = armedKey === reachKey;

  const pick = (id: string) => {
    hold.current = 0;
    setAuto(false);
    setMode({ kind: 'fresh', from: 0 });
    if (id !== start) setStart(id);
  };
  const chooseSeason = (s: Season) => {
    hold.current = 0;
    setAuto(false);
    setMode({ kind: 'fresh', from: 0 });
    setSeason(s);
  };
  const slide = (value: number) => {
    hold.current = 0;
    setAuto(false);
    setMode({ kind: 'slide', from: minutes });
    setN(value);
  };
  const togglePlay = () => {
    hold.current = 0;
    if (auto) {
      setAuto(false);
      return;
    }
    setAuto(true);
    if (n >= MAX) setN(MIN);
  };

  // Where each pier sits on the frame, in mask pixels.
  const pos = useMemo(() => {
    const map = new Map<string, Pt>();
    if (!shape) return map;
    for (const stop of allStops) {
      const p = project(shape, stop.lat, stop.lon);
      map.set(stop.id, [p.x * shape.W, p.y * shape.H]);
    }
    return map;
  }, [shape, allStops]);
  const seeds = useMemo(() => [...pos.values()], [pos]);
  const { water, lakeUrl, failed: waterFailed } = useWater(shape, seeds);
  const frame = useMemo<Box | null>(() => (pos.size ? frameOf([...pos.values()], wide) : null), [pos, wide]);
  const [vx, vy, vw, vh] = frame ?? [0, 0, 1260, 1000];

  // Mask pixels per screen pixel, and the overlays (wide screens) for label placement.
  const svg = useRef<SVGSVGElement>(null);
  const countBox = useRef<HTMLDivElement>(null);
  const controlBox = useRef<HTMLDivElement>(null);
  const [k, setK] = useState(1);
  const [blocks, setBlocks] = useState<Box[]>([]);
  useLayoutEffect(() => {
    const el = svg.current;
    if (!el || !frame) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const kk = vw / r.width;
      setK(kk);
      const out: Box[] = [];
      if (wide)
        for (const box of [countBox.current, controlBox.current]) {
          if (!box) continue;
          const b = box.getBoundingClientRect();
          out.push([vx + (b.left - r.left) * kk, vy + (b.top - r.top) * kk, b.width * kk, b.height * kk]);
        }
      setBlocks(out);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (countBox.current) ro.observe(countBox.current);
    if (controlBox.current) ro.observe(controlBox.current);
    return () => ro.disconnect();
  }, [frame, vx, vy, vw, wide]);

  const ride = useMemo(() => new Map((reach?.piers ?? []).map((p) => [p.stopId, p])), [reach]);
  const names = useMemo(() => new Map((day?.stops ?? []).map((s) => [s.id, s.name])), [day]);
  const lit = (reach?.piers ?? []).filter((p) => p.ride <= minutes);
  const count = lit.length;
  const far = lit[lit.length - 1];
  const shown = useCountTo(count);
  const startName = names.get(start) ?? findPierInLake(LAKE, start)?.name ?? '';

  // Delay before a newly lit line draws: in order of arrival.
  const delayOf = (t: number) => {
    if (!armed || reduce || mode.kind === 'auto') return 0;
    if (mode.kind === 'fresh') return Math.round((t / Math.max(1, minutes)) * 1400);
    return t > mode.from ? Math.round(((t - mode.from) / Math.max(1, minutes - mode.from)) * 420) : 0;
  };

  const edges = useMemo(() => {
    if (!reach) return [];
    return reach.edges.flatMap((edge) => {
      const a = pos.get(edge.from);
      const b = pos.get(edge.to);
      if (!a || !b) return [];
      const pts = water ? water.way(edge.from, a, edge.to, b) : [a, b];
      return [{ ...edge, d: pathOf(pts), len: lengthOf(pts) }];
    });
  }, [reach, pos, water]);

  // Labels: the start, the pier under the pointer, then the lit piers in order of arrival, each
  // where it fits (right, left, above, below), never over a dot, another label or the overlays.
  const fs = (wide ? 15 : 12) * k;
  const fsSub = (wide ? 12.5 : 10.5) * k;
  const dotR = (id: string) => (id === start ? 7 : ride.get(id) && ride.get(id)!.ride <= minutes ? 5 : ride.has(id) ? 4 : 3) * k;
  const labels = (() => {
    if (!day || !frame) return [];
    const placed: { id: string; x: number; y: number; anchor: 'start' | 'end' | 'middle'; name: string; sub: string; box: Box }[] = [];
    const taken: Box[] = [...blocks];
    for (const s of day.stops) {
      const p = pos.get(s.id);
      if (!p) continue;
      const r = dotR(s.id) + 2 * k;
      taken.push([p[0] - r, p[1] - r, r * 2, r * 2]);
    }
    const order = [start, ...(hover && hover !== start ? [hover] : []), ...lit.map((l) => l.stopId).filter((id) => id !== hover)];
    for (const id of order) {
      const p = pos.get(id);
      const name = names.get(id);
      if (!p || !name) continue;
      const r = ride.get(id);
      const sub = id === start ? 'Start' : r ? duration(r.ride) : 'No direct boat';
      const w = Math.max(name.length * 0.56 * fs, sub.length * 0.56 * fsSub);
      const h = fs * 1.1 + fsSub * 1.25;
      const g = dotR(id) + 5 * k;
      const candidates: { box: Box; x: number; anchor: 'start' | 'end' | 'middle' }[] = [
        { box: [p[0] + g, p[1] - h / 2, w, h], x: p[0] + g, anchor: 'start' },
        { box: [p[0] - g - w, p[1] - h / 2, w, h], x: p[0] - g, anchor: 'end' },
        { box: [p[0] - w / 2, p[1] - g - h, w, h], x: p[0], anchor: 'middle' },
        { box: [p[0] - w / 2, p[1] + g, w, h], x: p[0], anchor: 'middle' },
      ];
      const forced = id === start || id === hover;
      const own = taken.filter((b) => !(b[0] <= p[0] && p[0] <= b[0] + b[2] && b[1] <= p[1] && p[1] <= b[1] + b[3] && b[2] < 30 * k));
      const inFrame = (b: Box) => b[0] >= vx && b[1] >= vy && b[0] + b[2] <= vx + vw && b[1] + b[3] <= vy + vh;
      const fit = candidates.find((c) => inFrame(c.box) && !own.some((b) => overlaps(b, c.box))) ?? (forced ? candidates.find((c) => inFrame(c.box)) ?? candidates[0] : null);
      if (!fit) continue;
      taken.push(fit.box);
      placed.push({ id, x: fit.x, y: fit.box[1], anchor: fit.anchor, name, sub, box: fit.box });
    }
    return placed;
  })();

  // Picking a pier on the map: the nearest one to a tap (generous on touch) or a click; hover on a mouse.
  const toFrame = (e: ReactPointerEvent): Pt | null => {
    const el = svg.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return [vx + (e.clientX - r.left) * k, vy + (e.clientY - r.top) * k];
  };
  const nearest = (pt: Pt, px: number) => {
    let best: string | null = null;
    let bd = (px * k) ** 2;
    for (const s of day?.stops ?? []) {
      const p = pos.get(s.id);
      if (!p) continue;
      const d = (p[0] - pt[0]) ** 2 + (p[1] - pt[1]) ** 2;
      if (d < bd) {
        bd = d;
        best = s.id;
      }
    }
    return best;
  };
  const down = useRef<{ x: number; y: number; t: number } | null>(null);
  const onPointerDown = (e: ReactPointerEvent) => {
    down.current = { x: e.clientX, y: e.clientY, t: performance.now() };
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    const d = down.current;
    down.current = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12 || performance.now() - d.t > 700) return;
    const pt = toFrame(e);
    const id = pt && nearest(pt, e.pointerType === 'mouse' ? 22 : 34);
    if (id) pick(id);
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const pt = toFrame(e);
    setHover(pt ? nearest(pt, 22) : null);
  };

  const stopsSorted = useMemo(() => [...(day?.stops ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'de')), [day]);
  const chips = STARTS.filter((id) => names.has(id));
  const dates = days ? { summer: days.summer.date, winter: days.winter.date, today: days.today.date } : null;
  const seasonLabel = (s: Season) =>
    !dates ? '' : s === 'today' ? 'Today' : `${monthOf(dates[s])} · ${s === 'summer' ? 'summer' : 'winter'}`;
  const pierOption = findPierInLake(LAKE, start);
  const ticks = (reach?.piers ?? []).filter((p) => p.ride <= MAX);
  const ready = Boolean(day && frame && (water || waterFailed));
  const mapLabel = day
    ? `Map of Lake Lucerne: ${count} ${count === 1 ? 'pier' : 'piers'} within ${minutes} minutes of ${startName} on one boat`
    : 'Map of Lake Lucerne, loading';

  const counter = (
    <div className="pp-how-far__count" ref={countBox}>
      <div className="pp-how-far__count-n" aria-hidden="true">
        {ready ? shown : '\u00a0'}
      </div>
      <div className="pp-how-far__count-what" aria-live="polite">
        {ready ? (
          <>
            <span className="pp-how-far__sr">{count} </span>
            {count === 1 ? 'pier' : 'piers'} within {duration(minutes)}
          </>
        ) : (
          '\u00a0'
        )}
      </div>
      <div className="pp-how-far__count-from">{ready ? `from ${startName}, on one boat, no change` : '\u00a0'}</div>
      <div className="pp-how-far__rule" />
      {ready && reach && (far ? (
        <>
          <div className="pp-how-far__far">
            Furthest so far: {names.get(far.stopId)} · {duration(far.ride)}
          </div>
          <div className="pp-how-far__far-sub">
            Fastest boat leaves {startName} at <span className="tabular-nums">{hhmm(far.dep)}</span> ·{' '}
            {far.boats === 1 ? 'the only direct boat that day' : `${far.boats} direct boats that day`}
          </div>
        </>
      ) : reach.piers.length ? (
        <>
          <div className="pp-how-far__far">Give it a few more minutes</div>
          <div className="pp-how-far__far-sub">The first pier is {duration(reach.piers[0].ride)} away.</div>
        </>
      ) : (
        <>
          <div className="pp-how-far__far">No boat leaves {startName} that day</div>
          <div className="pp-how-far__far-sub">Pick another pier or another day.</div>
        </>
      ))}
    </div>
  );

  return (
    <section id="how-far" ref={section} className="pp-how-far__one" aria-labelledby="pp-how-far-title">
      <div className="pp-how-far__pad">
        <p className="pp-how-far__eyebrow">How far by boat · Lake Lucerne</p>
        <h2 id="pp-how-far-title" className="pp-how-far__title">
          Where can you be by boat in <span className="pp-how-far__n">{minutes}</span> minutes?
        </h2>
        <p className="pp-how-far__lede">
          Pick a pier and give yourself some time. Every pier you can reach on one boat, without a change, lights up in the order the boat gets there.
        </p>

        {failed ? (
          <p className="pp-how-far__lede">
            The timetable can’t be read just now. <Link to={searchFromPath(LAKE, LUZERN)} className="pp-how-far__link">Search trips on Lake Lucerne</Link>
          </p>
        ) : (
          <div className="pp-how-far__stage">
            <div className={`pp-how-far__map${ready ? '' : ' is-loading'}`} style={{ aspectRatio: `${vw} / ${vh}` }}>
              <svg
                ref={svg}
                viewBox={`${vx} ${vy} ${vw} ${vh}`}
                role="img"
                aria-label={mapLabel}
                className={hover ? 'is-pointing' : undefined}
                onPointerDown={onPointerDown}
                onPointerUp={onPointerUp}
                onPointerMove={onPointerMove}
                onPointerLeave={() => setHover(null)}
              >
                {shape && (lakeUrl || waterFailed) && (
                  <>
                    <defs>
                      <mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={shape.W} height={shape.H}>
                        <image href={lakeUrl ?? shape.maskUrl} x={0} y={0} width={shape.W} height={shape.H} preserveAspectRatio="none" />
                      </mask>
                    </defs>
                    <rect x={0} y={0} width={shape.W} height={shape.H} fill="#21506A" mask={`url(#${maskId})`} />
                  </>
                )}
                {ready &&
                  edges.map((e) => {
                    const on = armed && e.t <= minutes;
                    const delay = on ? delayOf(e.t) : 0;
                    return (
                      <g key={`${reachKey}:${e.from}>${e.to}`}>
                        <path
                          d={e.d}
                          pathLength={1}
                          className="pp-how-far__seg"
                          strokeWidth={2.6 * k}
                          style={{ strokeDashoffset: on ? 0 : 1, transitionDuration: on ? '700ms' : '250ms', transitionDelay: `${delay}ms` }}
                        />
                        <path
                          d={e.d}
                          pathLength={Math.max(1, e.len / k)}
                          className="pp-how-far__flow"
                          strokeWidth={3 * k}
                          style={{ opacity: on ? 0.85 : 0, transitionDelay: on ? `${delay + 700}ms` : '0ms', animationPlayState: inView && visible ? 'running' : 'paused' }}
                        />
                      </g>
                    );
                  })}
                {ready && pos.get(start) && (
                  <circle cx={pos.get(start)![0]} cy={pos.get(start)![1]} r={9 * k} strokeWidth={2 * k} className="pp-how-far__pulse" style={{ animationPlayState: inView && visible ? 'running' : 'paused' }} />
                )}
                {ready &&
                  day!.stops.map((s) => {
                    const p = pos.get(s.id);
                    if (!p) return null;
                    const r = ride.get(s.id);
                    const isStart = s.id === start;
                    const on = isStart || (!!r && r.ride <= minutes);
                    const later = !!r && !on;
                    return (
                      <circle
                        key={s.id}
                        cx={p[0]}
                        cy={p[1]}
                        r={dotR(s.id) + (hover === s.id ? 2 * k : 0)}
                        className="pp-how-far__pin"
                        style={{
                          fill: on || hover === s.id ? '#F2F0E9' : '#8D9A9C',
                          opacity: on || hover === s.id ? 1 : later ? 0.85 : 0.4,
                          transitionDelay: `${on && !isStart && r ? delayOf(r.ride) : 0}ms`,
                        }}
                      />
                    );
                  })}
                {ready &&
                  labels.map((l) => (
                    <g key={l.id} className="pp-how-far__lab" aria-hidden="true">
                      <text x={l.x} y={l.y + fs * 0.95} textAnchor={l.anchor} fontSize={fs} strokeWidth={4 * k} className="pp-how-far__lab-name">
                        {l.name}
                      </text>
                      <text x={l.x} y={l.y + fs * 1.1 + fsSub * 0.95} textAnchor={l.anchor} fontSize={fsSub} strokeWidth={4 * k} className="pp-how-far__lab-sub">
                        {l.sub}
                      </text>
                    </g>
                  ))}
              </svg>
              {!ready && <span className="pp-how-far__sr">Loading the timetable</span>}
            </div>
            <p className="pp-how-far__hint">{wide ? 'Click a pier on the map to start there.' : 'Tap a pier on the map to start there.'}</p>

            {counter}

            <div className="pp-how-far__controls" ref={controlBox}>
              <div className="pp-how-far__slider">
                <div className="pp-how-far__slider-head">
                  <label htmlFor="pp-how-far-mins">Minutes on the boat</label>
                  <span className="pp-how-far__slider-value tabular-nums">{duration(minutes)}</span>
                  {!reduce && (
                    <button type="button" className="pp-how-far__play" onClick={togglePlay} aria-label={playing ? 'Pause the demo' : 'Play the demo'}>
                      {playing ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                          <rect x="6" y="4" width="4" height="16" rx="1" />
                          <rect x="14" y="4" width="4" height="16" rx="1" />
                        </svg>
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                          <polygon points="6 4 20 12 6 20 6 4" />
                        </svg>
                      )}
                    </button>
                  )}
                </div>
                <div className="pp-how-far__ticks" aria-hidden="true">
                  {ticks.map((t) => (
                    <span key={t.stopId} style={{ left: `${(Math.max(0, t.ride - MIN) / (MAX - MIN)) * 100}%`, opacity: t.ride <= minutes ? 1 : 0.28 }} />
                  ))}
                </div>
                <input
                  id="pp-how-far-mins"
                  className="pp-how-far__range"
                  type="range"
                  min={MIN}
                  max={MAX}
                  step={1}
                  value={minutes}
                  disabled={!ready}
                  onChange={(e) => slide(+e.target.value)}
                  aria-valuetext={duration(minutes)}
                />
                <div className="pp-how-far__scale" aria-hidden="true">
                  <span style={{ left: '0%' }}>15 min</span>
                  {Array.from({ length: Math.floor(MAX / 60) }, (_, i) => (
                    <span key={i} style={{ left: `${(((i + 1) * 60 - MIN) / (MAX - MIN)) * 100}%` }}>
                      {i + 1} h
                    </span>
                  ))}
                </div>
              </div>

              <div className="pp-how-far__piers" role="group" aria-label="Starting pier">
                {chips.map((id) => (
                  <button key={id} type="button" className="pp-how-far__chip" aria-pressed={id === start} onClick={() => pick(id)}>
                    {names.get(id)}
                  </button>
                ))}
                <label className="pp-how-far__select">
                  <span className="pp-how-far__sr">Another pier</span>
                  <select value={chips.includes(start) ? '' : start} onChange={(e) => e.target.value && pick(e.target.value)} disabled={!day}>
                    <option value="">{chips.includes(start) ? 'Another pier…' : startName}</option>
                    {stopsSorted.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </label>
              </div>

              <div className="pp-how-far__row">
                <div className="pp-how-far__seasons" role="group" aria-label="Timetable day">
                  {(['summer', 'winter', 'today'] as Season[]).map((s) => (
                    <button key={s} type="button" aria-pressed={s === season} onClick={() => chooseSeason(s)} disabled={!dates}>
                      {seasonLabel(s) || '\u00a0'}
                    </button>
                  ))}
                </div>
                <Link to={searchFromPath(LAKE, start)} className="pp-how-far__gold">
                  Search trips from {startName || 'Luzern'}
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14" />
                    <path d="m12 5 7 7-7 7" />
                  </svg>
                </Link>
              </div>
            </div>

            {ready && lit.length > 0 && (
              <div className="pp-how-far__list">
                <p className="pp-how-far__list-head">Reached from {startName}, fastest boat</p>
                <ul>
                  {(allShown ? lit : lit.slice(0, LIST_CAP)).map((l) => {
                    const to = findPierInLake(LAKE, l.stopId);
                    return (
                      <li key={l.stopId}>
                        <Link to={to && pierOption ? searchHref(LAKE, pierOption, to) : searchFromPath(LAKE, start)}>
                          <span>{names.get(l.stopId)}</span>
                          <span className="tabular-nums">{duration(l.ride)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
                {lit.length > LIST_CAP && (
                  <button type="button" className="pp-how-far__more" onClick={() => setAllShown((v) => !v)} aria-expanded={allShown}>
                    {allShown ? 'Show fewer' : `Show all ${lit.length} piers`}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {day && (
          <p className="pp-how-far__note">
            {longDate(day.date)}, the official timetable. For each pier: the fastest direct boat of the day, no changes. Lines follow the water in the order the boat calls; they are not its exact course.
          </p>
        )}
      </div>
    </section>
  );
}
