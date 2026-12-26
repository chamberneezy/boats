// E · The whole lake (round 2 of the design canvas, "R05 The whole lake"). One real trip, Luzern to
// Flüelen on a summer Wednesday, told pier by pier: as the visitor scrolls, the trip draws itself on
// the true shape of Lake Lucerne (OpenStreetMap water mask) and each pier lights up with its real
// time from the published timetable. The map stays beside the cards on a computer and sits on top as
// a strip on a phone. Then the arrival, the lake's paddle steamers, the other eleven lakes and the
// apps. Every number is computed from Lake Lucerne's timetable package.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, CalendarDays, Crosshair, Pause, Play } from 'lucide-react';
import { Link } from 'react-router';
import { StoreBadges } from '../../../components/StoreBadges';
import { guidePathIn } from '../../../i18n/i18n';
import { findPierInLake } from '../../../piers';
import { allPierPlaces, pierPagePath, routePagePath } from '../../../places';
import { searchHref } from '../../data';
import { hhmm, LAKE_LIST, lakePhoto, minutesNow, positionAt, project, useLakeShape, type LakeShape } from '../kit';
import { LAKE_FACTS, lakeCard, PIER_FACTS, STEAMERS } from './facts';
import {
  capital,
  dayMonthYear,
  duration,
  FLUELEN,
  inWords,
  isToday,
  LAKE,
  leavesLuzern,
  longDate,
  LUZERN,
  monthOf,
  shortDate,
  useModel,
  weekdayOf,
  type Model,
  type Status,
  type TripStop,
} from './model';
import { along, lengthOf, loadWater, pathD, type Pt, type Water } from './water';
import './style.css';

const PLANNER_PATH = '/boat-trips-switzerland';
const LAKE_LEVEL = LAKE_FACTS[LAKE]?.elevationM ?? null;

// ---- Small hooks ---------------------------------------------------------------------------------

function useReducedMotion() {
  const [reduce, setReduce] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduce(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduce;
}

/** Whether the element is on (or near) the screen; `once` keeps it true after the first time. */
function useInView<T extends Element>(once = false, rootMargin = '0px') {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) setInView(false);
      },
      { rootMargin, threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [once, rootMargin]);
  return [ref, inView] as const;
}

/** Fades and lifts its content in the first time it comes into view. */
function Reveal({ children, className = '', as: Tag = 'div', delay = 0 }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'li'; delay?: number }) {
  const [ref, seen] = useInView<HTMLDivElement>(true, '0px 0px -8% 0px');
  return (
    <Tag ref={ref as never} className={`wl-reveal ${seen ? 'is-in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </Tag>
  );
}

function useDocumentVisible() {
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden);
  useEffect(() => {
    const on = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return visible;
}

function useWater(shape: LakeShape | null) {
  const [water, setWater] = useState<Water | null>(null);
  useEffect(() => {
    if (!shape) return;
    let live = true;
    void loadWater(shape.maskUrl).then((w) => live && setWater(w));
    return () => {
      live = false;
    };
  }, [shape]);
  return water;
}

// ---- Geometry ------------------------------------------------------------------------------------

const toFrame = (shape: LakeShape, lat: number, lon: number): Pt => {
  const p = project(shape, lat, lon);
  return [p.x * shape.W, p.y * shape.H];
};

const fromFrame = (shape: LakeShape, [x, y]: Pt) => {
  const world = 256 * 2 ** shape.z;
  const lon = ((x + shape.x0) / world) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + shape.y0)) / world))) * 180) / Math.PI;
  return { lat, lon };
};

const coordText = (lat: number, lon: number) => `${lat.toFixed(4)}° N · ${lon.toFixed(4)}° E`;

/** Where the boat of the trip is at minute t: on leg k (from stop k to k+1) a fraction f along, or at stop k. */
function locate(stops: TripStop[], t: number): { k: number; f: number; at: boolean } {
  const n = stops.length;
  if (t <= stops[0].dep) return { k: 0, f: 0, at: true };
  for (let k = 0; k < n - 1; k++) {
    if (t >= stops[k].arr && t <= stops[k].dep) return { k, f: 0, at: true };
    if (t > stops[k].dep && t < stops[k + 1].arr) return { k, f: (t - stops[k].dep) / Math.max(1, stops[k + 1].arr - stops[k].dep), at: false };
  }
  return { k: n - 1, f: 0, at: true };
}

/** Scroll progress (0 = Luzern, n-1 = Flüelen) as a minute of the trip. */
function timeAt(stops: TripStop[], p: number) {
  const n = stops.length;
  if (p <= 0) return stops[0].dep;
  if (p >= n - 1) return stops[n - 1].arr;
  const k = Math.floor(p);
  const f = p - k;
  return stops[k].dep + f * (stops[k + 1].arr - stops[k].dep);
}

const LABEL_SIDE: Record<string, 'l' | 'r' | 't' | 'b'> = {
  Luzern: 'l',
  Verkehrshaus: 't',
  Hertenstein: 'b',
  Weggis: 't',
  Vitznau: 'r',
  Beckenried: 'b',
  Gersau: 't',
  Treib: 't',
  Brunnen: 'r',
  Rütli: 'l',
  Sisikon: 'r',
  Tellsplatte: 'l',
  Bauen: 'l',
  'Isleten-Isenthal': 'l',
  Flüelen: 'r',
};

// ---- The page ------------------------------------------------------------------------------------

export default function WholeLake() {
  const status = useModel();
  const shape = useLakeShape(LAKE);
  const water = useWater(shape);
  return (
    <div className="pp-whole-lake">
      <Intro status={status} />
      {status.state === 'ready' ? <Scene model={status.model} shape={shape} water={water} /> : status.state === 'loading' ? <SceneSkeleton /> : null}
      <Arrival status={status} />
      <Steamers />
      <Lakes />
      <Apps />
    </div>
  );
}

// ---- 1 · The trip as a title ---------------------------------------------------------------------

function Intro({ status }: { status: Status }) {
  const model = status.state === 'ready' ? status.model : null;
  const loading = status.state === 'loading';
  const first = model?.stops[0];
  const last = model?.stops[model.stops.length - 1];
  const [lineRef, lineSeen] = useInView<HTMLDivElement>(false);
  const minutes = first && last ? last.arr - first.dep : 0;
  return (
    <section className="wl-intro" aria-labelledby="wl-intro-title">
      <div className="wl-wrap">
        <div className="wl-intro-top">
          <p className="wl-eyebrow">One trip, the whole lake</p>
          {model ? (
            <p className="wl-chip">
              <CalendarDays size={16} aria-hidden="true" />
              {longDate(model.summer.date)} · summer timetable
            </p>
          ) : loading ? (
            <span className="wl-chip wl-skel" aria-hidden="true">
              Wednesday 14 July 2027 · summer timetable
            </span>
          ) : null}
        </div>
        <h2 id="wl-intro-title" className="wl-title">
          <span className="wl-h1">{first?.name ?? 'Luzern'}</span>
          <span className="wl-trackrow" aria-hidden={!model}>
            <span className={`wl-big-time ${model ? '' : 'wl-skel'}`}>{first ? hhmm(first.dep) : '00:00'}</span>
            <span ref={lineRef} className={`wl-track ${lineSeen ? 'is-on' : ''}`}>
              <span className="wl-track-line" />
              <span className="wl-track-run">
                <span className="wl-track-dot" />
              </span>
            </span>
            <span className={`wl-big-time ${model ? '' : 'wl-skel'}`}>{last ? hhmm(last.arr) : '00:00'}</span>
          </span>
          <span className="wl-h1 wl-h1-end">{last?.name ?? 'Flüelen'}</span>
          {model && first && last ? (
            <span className="wl-sr">
              {' '}
              by boat, leaving at {hhmm(first.dep)} and arriving at {hhmm(last.arr)}
            </span>
          ) : null}
        </h2>

        {status.state !== 'none' ? (
          <div className="wl-stats">
            <Reveal className="wl-stat">
              <div className={`wl-stat-num ${model ? '' : 'wl-skel'}`}>
                {model ? (
                  <>
                    {Math.floor(minutes / 60)} h {minutes % 60}
                    <span className="wl-stat-unit"> min</span>
                  </>
                ) : (
                  '0 h 00'
                )}
              </div>
              <p>{model ? `on one boat, with no change and ${inWords(model.stops.length - 2)} piers on the way.` : '\u00a0'}</p>
            </Reveal>
            <Reveal className="wl-stat" delay={120}>
              <div className={`wl-stat-num ${model ? '' : 'wl-skel'}`}>{model ? model.fullSummer.length : '0'}</div>
              <p>{model ? `trips go all the way from Luzern to Flüelen on ${weekdayOf(model.summer.date)} ${dayMonthYear(model.summer.date)}.` : '\u00a0'}</p>
            </Reveal>
            <Reveal className="wl-stat" delay={240}>
              <div className={`wl-stat-num ${model ? '' : 'wl-skel'}`}>{model ? model.fullWinter.length : '0'}</div>
              <p>
                {model
                  ? `on a ${monthOf(model.winter.date)} ${weekdayOf(model.winter.date)} (${dayMonthYear(model.winter.date)}). Boats are seasonal; Lacus knows it.`
                  : '\u00a0'}
              </p>
            </Reveal>
          </div>
        ) : null}

        <p className="wl-lead">
          The lake has several arms, so a boat from Luzern to Flüelen changes direction again and again. Scroll down the lake: the line draws itself and each pier lights up with
          its real time. The boat on the map follows your scroll; press play to let it sail on its own, or drag the time yourself.
        </p>
      </div>
    </section>
  );
}

// ---- 2 · The pinned scene ------------------------------------------------------------------------

function SceneSkeleton() {
  return (
    <section className="wl-scene-wrap" aria-hidden="true">
      <div className="wl-wide">
        <div className="wl-scene">
          <div className="wl-panel">
            <div className="wl-panel-head">
              <span className="wl-skel wl-skel-dark">The 00:00 from Luzern</span>
            </div>
            <div className="wl-mapbox">
              <div className="wl-map wl-map-skel" style={{ aspectRatio: '1.38' }} />
            </div>
          </div>
          <div className="wl-cards">
            {[0, 1, 2].map((k) => (
              <div key={k} className="wl-card wl-card-skel" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

const SPEED = 1 / 0.14; // minutes of the trip per second when it plays on its own (2 h 43 in about 23 s)

function Scene({ model, shape, water }: { model: Model; shape: LakeShape | null; water: Water | null }) {
  const { stops } = model;
  const n = stops.length;
  const tMin = stops[0].dep;
  const tMax = stops[n - 1].arr;
  const reduce = useReducedMotion();
  const visible = useDocumentVisible();
  const [sceneRef, sceneInView] = useInView<HTMLElement>(false, '200px 0px');

  // ---- where the boat is: the scroll, or the play button and the slider
  const [progress, setProgress] = useState(0);
  const [mode, setMode] = useState<'scroll' | 'manual'>('scroll');
  const [manualT, setManualT] = useState(tMin);
  const [playing, setPlaying] = useState(false);
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const manualScrollY = useRef(0);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const cards = cardRefs.current;
      if (!cards.length || !cards[0]) return;
      const phone = window.matchMedia('(max-width: 1023px)').matches;
      let focus = window.innerHeight * 0.5;
      if (phone && panelRef.current) {
        const bottom = Math.max(0, panelRef.current.getBoundingClientRect().bottom);
        focus = bottom + (window.innerHeight - bottom) * 0.38;
      }
      const centers = cards.map((c) => {
        if (!c) return 0;
        const r = c.getBoundingClientRect();
        return r.top + Math.min(r.height / 2, phone ? 90 : 150);
      });
      let p = 0;
      if (focus <= centers[0]) p = 0;
      else if (focus >= centers[centers.length - 1]) p = centers.length - 1;
      else
        for (let k = 0; k < centers.length - 1; k++)
          if (focus >= centers[k] && focus < centers[k + 1]) {
            p = k + (focus - centers[k]) / Math.max(1, centers[k + 1] - centers[k]);
            break;
          }
      setProgress((old) => (Math.abs(old - p) > 0.0005 ? p : old));
      if (modeRef.current === 'manual' && Math.abs(window.scrollY - manualScrollY.current) > 60) {
        setMode('scroll');
        setPlaying(false);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [n]);

  // Play: the boat sails on its own, then waits a moment at Flüelen and starts again.
  const running = playing && sceneInView && visible && !reduce;
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let last = performance.now();
    let hold = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      setManualT((t) => {
        if (t >= tMax) {
          hold += dt;
          if (hold > 1.6) {
            hold = 0;
            return tMin;
          }
          return t;
        }
        return Math.min(tMax, t + dt * SPEED);
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, tMin, tMax]);

  const t = mode === 'scroll' ? timeAt(stops, progress) : manualT;
  const takeOver = (nextT: number) => {
    manualScrollY.current = window.scrollY;
    setMode('manual');
    setManualT(nextT);
  };
  const toggle = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    takeOver(t >= tMax ? tMin : t);
    setPlaying(true);
  };

  // ---- the map's geometry
  const geo = useMemo(() => {
    if (!shape) return null;
    const pts = stops.map((s) => toFrame(shape, s.lat, s.lon));
    const legs = pts.slice(0, -1).map((a, k) => (water ? water.way(a, pts[k + 1]) : [a, pts[k + 1]]));
    const lens = legs.map(lengthOf);
    const cum = [0];
    lens.forEach((l) => cum.push(cum[cum.length - 1] + l));
    const full: Pt[] = legs.flatMap((leg, k) => (k ? leg.slice(1) : leg));
    // The view: the trip's piers with room around them for the names.
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const x0 = Math.max(0, Math.min(...xs) - 0.1 * shape.W);
    const x1 = Math.min(shape.W, Math.max(...xs) + 0.085 * shape.W);
    const y0 = Math.max(0, Math.min(...ys) - 0.085 * shape.H);
    const y1 = Math.min(shape.H, Math.max(...ys) + 0.075 * shape.H);
    const onTrip = new Set(stops.map((s) => s.id));
    const others = model.summer.stops.filter((s) => !onTrip.has(s.id)).map((s) => toFrame(shape, s.lat, s.lon));
    return { pts, legs, lens, cum, total: cum[cum.length - 1], full, view: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, others };
  }, [shape, water, stops, model.summer.stops]);

  // Ways between piers for the day's other boats, worked out a few at a time once the mask is in.
  const ways = useRef(new Map<string, Pt[]>());
  const [, setWaysVersion] = useState(0);
  const stopPts = useMemo(() => {
    const m = new Map<string, Pt>();
    if (shape) for (const s of model.summer.stops) m.set(s.id, toFrame(shape, s.lat, s.lon));
    return m;
  }, [shape, model.summer.stops]);
  useEffect(() => {
    if (!water || !sceneInView) return;
    const pairs: [string, string][] = [];
    for (const trip of model.summer.trips)
      for (let i = 0; i + 1 < trip.calls.length; i++) {
        const key = `${trip.calls[i].stopId}>${trip.calls[i + 1].stopId}`;
        if (!ways.current.has(key)) pairs.push([trip.calls[i].stopId, trip.calls[i + 1].stopId]);
      }
    let timer = 0;
    let at = 0;
    const step = () => {
      const until = performance.now() + 12;
      while (at < pairs.length && performance.now() < until) {
        const [a, b] = pairs[at++];
        const pa = stopPts.get(a);
        const pb = stopPts.get(b);
        if (pa && pb) ways.current.set(`${a}>${b}`, water.way(pa, pb));
      }
      if (at < pairs.length) timer = window.setTimeout(step, 30);
      else setWaysVersion((v) => v + 1);
    };
    timer = window.setTimeout(step, 200);
    return () => clearTimeout(timer);
  }, [water, sceneInView, model.summer.trips, stopPts]);

  // ---- the map's size on screen, so dots and lines keep their size in pixels
  const mapRef = useRef<HTMLDivElement>(null);
  const [mapPx, setMapPx] = useState(800);
  useLayoutEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setMapPx(entry.contentRect.width || 800));
    ro.observe(el);
    return () => ro.disconnect();
  }, [geo !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  const at = locate(stops, t);
  const curIdx = at.at ? at.k : at.k + (at.f > 0.5 ? 1 : 0);
  const litUpTo = at.k; // piers up to here are reached
  const drawn = geo ? geo.cum[at.k] + (at.at ? 0 : at.f * geo.lens[at.k]) : 0;
  const boatPt: Pt | null = geo ? (at.at ? geo.pts[at.k] : along(geo.legs[at.k], at.f)) : null;
  const boatPos = shape && boatPt ? fromFrame(shape, boatPt) : null;
  const here = stops[at.k];
  const next = stops[at.k + 1];
  const where =
    at.at && at.k === n - 1
      ? `Arrived in ${here.name} at ${hhmm(here.arr)}`
      : at.at
        ? `At ${here.name}, leaving at ${hhmm(here.dep)}`
        : `Between ${here.name} and ${next.name} · ${next.name} at ${hhmm(next.arr)}`;

  const otherBoats = useMemo(() => {
    if (!shape) return [];
    const out: { key: string; pt: Pt; ferry: boolean }[] = [];
    for (const trip of model.summer.trips) {
      if (trip.id === model.trip.id) continue;
      const pos = positionAt(trip, t);
      if (!pos) continue;
      const a = stopPts.get(pos.from);
      const b = stopPts.get(pos.to);
      if (!a || !b) continue;
      const way = pos.from === pos.to ? null : (ways.current.get(`${pos.from}>${pos.to}`) ?? [a, b]);
      out.push({ key: trip.id, pt: way ? along(way, pos.t) : a, ferry: trip.category === 'FAE' });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shape, model, t, stopPts, ways.current.size]);

  const u = geo ? geo.view.w / Math.max(200, mapPx) : 1; // frame pixels per CSS pixel
  const ids = useId().replace(/:/g, '');
  const summerDate = model.summer.date;
  const ferriesFromBeckenried = model.summer.trips.filter(
    (tr) => tr.category === 'FAE' && tr.calls.some((c) => model.summer.stops.find((s) => s.id === c.stopId)?.name.startsWith('Beckenried')),
  ).length;

  return (
    <section ref={sceneRef} className={`wl-scene-wrap ${sceneInView ? 'is-live' : ''}`} aria-label={`${stops[0].name} to ${stops[n - 1].name}, pier by pier`}>
      <div className="wl-wide">
        <div className="wl-scene">
          <div className="wl-panel" ref={panelRef}>
            <div className="wl-panel-head">
              <h3 className="wl-panel-title">
                The {hhmm(tMin)} from {stops[0].name}
              </h3>
              <p className="wl-panel-date">{longDate(summerDate)} · summer timetable</p>
            </div>
            <div className="wl-mapbox" style={geo ? ({ '--wl-ratio': geo.view.w / geo.view.h } as React.CSSProperties) : undefined}>
              {geo && shape ? (
                <div className="wl-map" ref={mapRef} style={{ aspectRatio: `${geo.view.w} / ${geo.view.h}` }}>
                  <StaticLake shape={shape} view={geo.view} u={u} others={geo.others} full={geo.full} id={ids} />
                  <svg
                    className="wl-map-layer"
                    viewBox={`${geo.view.x} ${geo.view.y} ${geo.view.w} ${geo.view.h}`}
                    role="img"
                    aria-label={`Map of Lake Lucerne with the trip from ${stops[0].name} to ${stops[n - 1].name} and its ${n} piers. ${where}.`}
                  >
                    <path
                      d={pathD(geo.full)}
                      pathLength={geo.total}
                      fill="none"
                      stroke="#F2F0E9"
                      strokeWidth={3.6 * u}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={`${geo.total} ${geo.total}`}
                      strokeDashoffset={Math.max(0, geo.total - drawn)}
                    />
                    {otherBoats.map((b) => (
                      <circle key={b.key} cx={b.pt[0]} cy={b.pt[1]} r={4.6 * u} fill={b.ferry ? '#A9CFDA' : '#4A90A4'} stroke="#16384A" strokeWidth={1.8 * u} />
                    ))}
                    {geo.pts.map((p, k) => (
                      <circle
                        key={stops[k].id}
                        className="wl-pin"
                        cx={p[0]}
                        cy={p[1]}
                        r={(k === curIdx ? 7.5 : 6) * u}
                        fill="#16384A"
                        stroke="#F2F0E9"
                        strokeWidth={2.6 * u}
                        opacity={k <= litUpTo ? 1 : 0.32}
                      />
                    ))}
                    {boatPt ? (
                      <g transform={`translate(${boatPt[0]} ${boatPt[1]})`}>
                        <circle className="wl-ring" r={10 * u} fill="none" stroke="#F2F0E9" strokeWidth={2 * u} />
                        <circle r={8.5 * u} fill="#F2F0E9" stroke="#16384A" strokeWidth={2.8 * u} />
                      </g>
                    ) : null}
                  </svg>
                  {geo.pts.map((p, k) => {
                    const s = stops[k];
                    const side = LABEL_SIDE[s.name] ?? 't';
                    return (
                      <div
                        key={s.id}
                        className={`wl-plabel wl-plabel-${side} ${k <= litUpTo ? 'is-lit' : ''} ${k === curIdx ? 'is-here' : ''}`}
                        aria-hidden="true"
                        style={{ left: `${((p[0] - geo.view.x) / geo.view.w) * 100}%`, top: `${((p[1] - geo.view.y) / geo.view.h) * 100}%` }}
                      >
                        <span className="wl-plabel-name">{s.name}</span>
                        <span className="wl-plabel-time">{hhmm(k === n - 1 ? s.arr : s.dep)}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="wl-map wl-map-skel" style={{ aspectRatio: '1.38' }} />
              )}

              <div className="wl-ctrl">
                <div className="wl-ctrl-row">
                  <button type="button" className="wl-btn" onClick={toggle} aria-label={playing ? 'Pause the trip' : 'Play the trip'} aria-pressed={playing}>
                    {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
                  </button>
                  <div className="wl-clock">{hhmm(t)}</div>
                  <label className="wl-range">
                    <span className="wl-sr">Time on the trip</span>
                    <input
                      type="range"
                      min={tMin}
                      max={tMax}
                      step={1}
                      value={Math.round(t)}
                      aria-valuetext={hhmm(t)}
                      onChange={(e) => {
                        setPlaying(false);
                        takeOver(Number(e.target.value));
                      }}
                    />
                  </label>
                </div>
                <div className="wl-ctrl-where">
                  <p aria-live="off">{where}</p>
                  {boatPos ? (
                    <p className="wl-coord">
                      <Crosshair size={13} aria-hidden="true" />
                      {coordText(boatPos.lat, boatPos.lon)}
                    </p>
                  ) : null}
                </div>
                <div className="wl-ctrl-legend">
                  {otherBoats.length ? (
                    <span className="wl-legend-boats">
                      <span className="wl-legend-dot" aria-hidden="true" />
                      {otherBoats.length === 1 ? '1 other boat' : `${otherBoats.length} other boats`} on the lake at {hhmm(t)}, from the same timetable
                    </span>
                  ) : null}
                  <span>{mode === 'scroll' ? 'The boat follows your scroll.' : 'Scroll on to hand the boat back to the page.'} Positions are drawn between piers, not GPS.</span>
                </div>
              </div>
            </div>
          </div>

          <ol className="wl-cards">
            {stops.map((s, k) => {
              const last = k === n - 1;
              const time = last ? s.arr : s.dep;
              const info = model.piers.get(s.id);
              const fact = PIER_FACTS[s.name];
              const pier = findPierInLake(LAKE, s.id);
              const away = Math.abs(k - (mode === 'scroll' ? progress : curIdx));
              const note = k === 0 ? 'departs' : last ? 'arrives' : s.arr !== s.dep ? `arrives ${hhmm(s.arr)}, leaves ${hhmm(s.dep)}` : 'a short stop';
              const derived = last
                ? `The end of the lake and of the trip: ${duration(s.arr - tMin)} and ${inWords(n - 1)} piers after ${stops[0].name}, on one boat.`
                : info && info.first !== null && info.last !== null
                  ? `From here one boat reaches ${info.reach} piers without a change. That day boats leave from ${hhmm(info.first)} to ${hhmm(info.last)}.`
                  : null;
              const ferry =
                s.name.startsWith('Beckenried') && ferriesFromBeckenried > 0
                  ? `A car ferry crosses from Beckenried to Gersau, from its own landing, and foot passengers ride it too: ${ferriesFromBeckenried} ferry trips on this ${weekdayOf(summerDate)}${model.ferries.winter === 0 ? `, none on ${dayMonthYear(model.winter.date)}` : ''}.`
                  : null;
              return (
                <li
                  key={s.id}
                  ref={(el) => {
                    cardRefs.current[k] = el;
                  }}
                  className={`wl-card ${away < 0.5 ? 'is-current' : ''}`}
                  style={{ '--wl-away': Math.min(1, away) } as React.CSSProperties}
                >
                  <div className="wl-card-top">
                    <span>
                      Pier {k + 1} of {n}
                    </span>
                    <span className="wl-tn">{k === 0 ? 'Departure' : `+${duration(time - tMin)}`}</span>
                  </div>
                  <div className="wl-card-time">
                    <span className="wl-card-hhmm">{hhmm(time)}</span>
                    <span className="wl-card-note">{note}</span>
                  </div>
                  <h4 className="wl-card-name">{pier ? <Link to={pierPagePath(s.id)}>{s.name}</Link> : s.name}</h4>
                  {fact ? (
                    <>
                      <p className="wl-card-fact">{fact.text}</p>
                      <p className="wl-card-src">Source: {fact.source}</p>
                    </>
                  ) : null}
                  {ferry ? <p className={fact ? 'wl-card-more' : 'wl-card-fact'}>{ferry}</p> : null}
                  {derived ? <p className={fact || ferry ? 'wl-card-more' : 'wl-card-fact'}>{derived}</p> : null}
                  {!fact ? <p className="wl-card-src">Source: Lacus timetable data</p> : null}
                  {info ? (
                    <div className="wl-bars">
                      <span>{shortDate(summerDate)}</span>
                      <span className="wl-bar">
                        <span style={{ width: `${Math.max(2, (info.summer / model.maxCount) * 100)}%` }} />
                      </span>
                      <span className="wl-tn wl-bar-n">{info.summer}</span>
                      <span>{shortDate(model.winter.date)}</span>
                      <span className="wl-bar wl-bar-winter">
                        <span style={{ width: `${Math.max(2, (info.winter / model.maxCount) * 100)}%` }} />
                      </span>
                      <span className="wl-tn wl-bar-n">{info.winter}</span>
                    </div>
                  ) : null}
                  {info ? <p className="wl-card-src">Trips that call at this pier that day</p> : null}
                  <div className="wl-card-foot">
                    <span>
                      <Crosshair size={14} aria-hidden="true" />
                      {coordText(s.lat, s.lon)}
                    </span>
                    {LAKE_LEVEL ? <span>Lake level {LAKE_LEVEL} m</span> : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** The lake itself, its outline, the day's other piers and the trip's way as a dotted line: drawn once. */
function StaticLake({ shape, view, u, others, full, id }: { shape: LakeShape; view: { x: number; y: number; w: number; h: number }; u: number; others: Pt[]; full: Pt[]; id: string }) {
  const mask = `wl-mask-${id}`;
  const grow = `wl-grow-${id}`;
  return (
    <svg className="wl-map-layer" viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} aria-hidden="true">
      <defs>
        <mask id={mask} maskUnits="userSpaceOnUse" x={0} y={0} width={shape.W} height={shape.H}>
          <image href={shape.maskUrl} x={0} y={0} width={shape.W} height={shape.H} preserveAspectRatio="none" />
        </mask>
        <filter id={grow} filterUnits="userSpaceOnUse" x={0} y={0} width={shape.W} height={shape.H}>
          <feMorphology operator="dilate" radius={1.3 * u} />
        </filter>
      </defs>
      <g filter={`url(#${grow})`}>
        <rect x={0} y={0} width={shape.W} height={shape.H} fill="rgba(242,240,233,0.42)" mask={`url(#${mask})`} />
      </g>
      <rect x={0} y={0} width={shape.W} height={shape.H} fill="#1D4459" mask={`url(#${mask})`} />
      {others.map((p, k) => (
        <circle key={k} cx={p[0]} cy={p[1]} r={3 * u} fill="rgba(242,240,233,0.3)" />
      ))}
      <path d={pathD(full)} fill="none" stroke="rgba(242,240,233,0.32)" strokeWidth={2 * u} strokeDasharray={`${1.5 * u} ${6 * u}`} strokeLinecap="round" />
    </svg>
  );
}

// ---- 3 · The arrival -----------------------------------------------------------------------------

function Arrival({ status }: { status: Status }) {
  const model = status.state === 'ready' ? status.model : null;
  const luzern = findPierInLake(LAKE, LUZERN);
  const fluelen = findPierInLake(LAKE, FLUELEN);
  const last = model?.stops[model.stops.length - 1];
  const todayLine = useMemo(() => {
    if (!model) return null;
    const date = model.today.date;
    const deps = model.fullToday.map(leavesLuzern).sort((a, b) => a - b);
    const when = isToday(date) ? `Today, ${longDate(date)}` : `On ${longDate(date)}`;
    if (!deps.length) return `${when}, no boat goes all the way from Luzern to Flüelen.`;
    const now = isToday(date) ? minutesNow() : -1;
    const left = deps.filter((d) => d >= now);
    const list = (ds: number[]) => (ds.length === 1 ? hhmm(ds[0]) : `${ds.slice(0, -1).map(hhmm).join(', ')} and ${hhmm(ds[ds.length - 1])}`);
    const count = deps.length === 1 ? 'one boat goes' : `${inWords(deps.length)} boats go`;
    if (!left.length) return `${when}, ${count} all the way; ${deps.length === 1 ? 'it' : 'the last'} left Luzern at ${hhmm(deps[deps.length - 1])}.`;
    return `${when}, ${count} all the way, leaving Luzern at ${list(deps)}.`;
  }, [model]);
  return (
    <section className="wl-arrival" aria-labelledby="wl-arrived">
      <div className="wl-wrap">
        <div className="wl-two wl-arrival-grid">
          <div>
            <p className="wl-eyebrow">Arrived</p>
            <h2 id="wl-arrived" className="wl-h2">
              {last ? (
                <>
                  {last.name}, <span className="wl-tn">{hhmm(last.arr)}</span>.
                </>
              ) : (
                'Flüelen.'
              )}
            </h2>
          </div>
          <div>
            <p className="wl-body-l">
              {model ? `${capital(inWords(model.stops.length))} piers, one boat. ` : ''}
              Lacus finds this trip, the ones with a change and the last boat home, on all twelve lakes, from the official timetable.
            </p>
            {todayLine ? <p className="wl-today">{todayLine}</p> : null}
            <a className="wl-gold" href={searchHref(LAKE, luzern, fluelen)}>
              Search Luzern to Flüelen
              <ArrowRight size={18} aria-hidden="true" />
            </a>
            <p className="wl-small">Lacus books nothing: Buy ticket opens the operator’s own shop.</p>
            <p className="wl-links">
              <Link to={routePagePath(LUZERN, FLUELEN)}>Luzern to Flüelen, every trip</Link>
              <Link to={guidePathIn(LAKE, 'en')}>The Lake Lucerne guide</Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Steamers() {
  if (STEAMERS.length < 2) return null;
  const from = Math.floor(STEAMERS[0].year / 10) * 10 - 2;
  const to = Math.ceil(STEAMERS[STEAMERS.length - 1].year / 10) * 10 + 2;
  const left = (y: number) => ((y - from) / (to - from)) * 100;
  const decades: number[] = [];
  for (let y = Math.ceil(from / 10) * 10; y <= to; y += 10) decades.push(y);
  const list = STEAMERS.map((s) => `${s.name} ${s.year}`).join(' · ');
  return (
    <section className="wl-steamers" aria-labelledby="wl-steamers-title">
      <div className="wl-wrap">
        <div className="wl-two wl-steamers-head">
          <h2 id="wl-steamers-title" className="wl-h3">
            {capital(inWords(STEAMERS.length))} paddle steamers sail on this lake.
          </h2>
          <p className="wl-body">
            They entered service between {STEAMERS[0].year} and {STEAMERS[STEAMERS.length - 1].year}. Where the operator publishes which boat runs which trip, Lacus shows its name on the trip.
          </p>
        </div>
        <p className="wl-steamer-list">{list}</p>
        <Reveal className="wl-timeline">
          <div role="img" aria-label={`Timeline: ${STEAMERS.map((s) => `${s.name} ${s.year}`).join(', ')}`} className="wl-timeline-inner">
            <span className="wl-timeline-line" aria-hidden="true" />
            {decades.map((y) => (
              <span key={y} className="wl-decade" style={{ left: `${left(y)}%` }} aria-hidden="true">
                {y}
              </span>
            ))}
            {STEAMERS.map((s, k) => (
              <div key={s.name} aria-hidden="true">
                <span className={`wl-steamer ${k % 2 ? 'is-low' : ''}`} style={{ left: `${left(s.year)}%`, transitionDelay: `${200 + k * 110}ms` }}>
                  <span className="wl-steamer-name">{s.name}</span>
                  <span className="wl-steamer-year">{s.year}</span>
                </span>
                <span className="wl-steamer-dot" style={{ left: `${left(s.year)}%` }} />
              </div>
            ))}
          </div>
        </Reveal>
        <p className="wl-small">Source: SGV’s own fleet pages.</p>
      </div>
    </section>
  );
}

// ---- 4 · One lake of twelve ----------------------------------------------------------------------

function Lakes() {
  const piers = allPierPlaces().length;
  return (
    <section className="wl-lakes" aria-labelledby="wl-lakes-title">
      <div className="wl-wrap">
        <h2 id="wl-lakes-title" className="wl-h2">
          That’s one lake
          <br />
          <span className="wl-sky">of twelve.</span>
        </h2>
        <div className="wl-two wl-lakes-head">
          <p className="wl-body-l">From Lake Geneva to Lake Maggiore: {piers} piers in one search, refreshed at 06:00, 12:00 and 18:00 Swiss time.</p>
          <p className="wl-body wl-muted-dark">
            Each lake opens its guide: the piers, the popular trips and the seasons. Size and depth from each lake’s Wikipedia article.{' '}
            <Link to={PLANNER_PATH}>Every popular trip on the twelve lakes, side by side</Link>.
          </p>
        </div>
        <ul className="wl-lake-grid">
          {LAKE_LIST.map((lake, k) => {
            const card = lakeCard(lake.id);
            return (
              <Reveal as="li" key={lake.id} className="wl-lake" delay={(k % 4) * 80}>
                <Link to={guidePathIn(lake.id, 'en')} className="wl-lake-link">
                  <span className="wl-lake-photo">
                    <img src={lakePhoto(lake.id)} alt={lake.name} loading="lazy" decoding="async" />
                    {lake.id === LAKE ? <span className="wl-lake-here">You just crossed it</span> : null}
                  </span>
                  <span className="wl-lake-text">
                    <span className="wl-lake-name">{lake.name}</span>
                    {card ? <span className="wl-lake-stat">{card.stat}</span> : null}
                    {card ? <span className="wl-lake-fact">{card.fact}</span> : null}
                  </span>
                </Link>
              </Reveal>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

// ---- 5 · The apps --------------------------------------------------------------------------------

function Apps() {
  return (
    <section className="wl-apps">
      <div className="wl-wrap wl-two wl-apps-grid">
        <div>
          <h2 className="wl-h3">Take the lake with you.</h2>
          <p className="wl-body-l">The Lacus apps for iPhone and Android are free and need no account. In the app you pick piers on the map of the lake and see every special cruise.</p>
        </div>
        <StoreBadges tone="light" className="wl-badges" />
      </div>
    </section>
  );
}
