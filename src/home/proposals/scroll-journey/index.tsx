// Proposal J, "A scroll journey" (design canvas round 2, R10): a drawn lake scene where scrolling
// moves a boat from Brunnen to Flüelen as the sky turns from day to evening, then how often that boat
// runs in summer, in winter and today, a line lit by scrolling, how Lacus works, and the apps.
// Every time, count and distance comes from Lake Lucerne's published timetable package.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { Link } from 'react-router';
import { StoreBadges } from '../../../components/StoreBadges';
import { guidePathIn, pagePathIn } from '../../../i18n/i18n';
import { findPierInLake, getPiers } from '../../../piers';
import { pierPagePath } from '../../../places';
import { LOGO_SRC, searchHref } from '../../data';
import { dayOf, hhmm, lakeMaskStyle, LAKE_LIST, pickDate, useLakeIndex, useLakeShape, type LakeDay, type LakeShape } from '../kit';
import { countWord, journeyOf, LAKE, legsOf, longDate, miniMapOf, type Journey, type Leg } from './journey';
import './style.css';

const BASE = import.meta.env.BASE_URL;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

// ---- Small hooks ---------------------------------------------------------------------------------

function useMedia(query: string): boolean {
  const [match, setMatch] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const on = () => setMatch(list.matches);
    on();
    list.addEventListener('change', on);
    return () => list.removeEventListener('change', on);
  }, [query]);
  return match;
}

const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)');

/** True while the element is on screen and the tab is visible. */
function useActive(ref: RefObject<Element | null>, margin = '0px'): boolean {
  const [inView, setInView] = useState(false);
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: margin });
    io.observe(el);
    const onVis = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [ref, margin]);
  return inView && visible;
}

/** Shown once: true from the first time the element comes into view. */
function useRevealed(ref: RefObject<Element | null>): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || shown) return;
    const io = new IntersectionObserver(([entry]) => entry.isIntersecting && setShown(true), { rootMargin: '0px 0px -12% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, shown]);
  return shown;
}

/** Runs `onFrame` once per animation frame after any scroll or resize (works the same in Safari). */
function useScrollFrame(onFrame: (fromScroll: boolean) => void) {
  const callback = useRef(onFrame);
  useEffect(() => {
    callback.current = onFrame;
  });
  useEffect(() => {
    let raf = 0;
    let scrolled = false;
    const run = () => {
      raf = 0;
      callback.current(scrolled);
      scrolled = false;
    };
    const ask = (fromScroll: boolean) => {
      scrolled ||= fromScroll;
      if (!raf) raf = requestAnimationFrame(run);
    };
    const onScroll = () => ask(true);
    const onResize = () => ask(false);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    ask(false);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
}

/** How far a pinned section has been scrolled through (0..1), or null when it is off screen. */
function pinnedProgress(section: HTMLElement | null, stage: HTMLElement | null): number | null {
  if (!section || !stage) return null;
  const r = section.getBoundingClientRect();
  const vh = window.innerHeight;
  if (r.bottom < 0 || r.top > vh) return null;
  const span = r.height - stage.offsetHeight;
  if (span <= 0) return null;
  // A short rest at both ends, so the boat waits at its first and last pier.
  return clamp((-r.top / span - 0.03) / 0.94);
}

/** A lake day loaded once: `which` as the kit's pickDate. */
function useDay(which: 'today' | 'summer' | 'winter'): LakeDay | null {
  const index = useLakeIndex(LAKE);
  return useMemo(() => (index ? dayOf(index, pickDate(index, which)) : null), [index, which]);
}

// ---- The page ------------------------------------------------------------------------------------

export default function ScrollJourney() {
  const summer = useDay('summer');
  const winter = useDay('winter');
  const today = useDay('today');
  const journey = useMemo(() => journeyOf(summer), [summer]);
  const shape = useLakeShape(LAKE);
  const reduce = useReducedMotion();

  return (
    <div className={`pp-scroll-journey${reduce ? ' is-reduced' : ''}`}>
      <Intro journey={journey} />
      <JourneyStage journey={journey} shape={shape} reduce={reduce} />
      <Seasons journey={journey} days={{ summer, winter, today }} />
      <Manifesto reduce={reduce} />
      <Steps journey={journey} summer={summer} reduce={reduce} />
      <Apps />
    </div>
  );
}

// ---- 1 · Intro -----------------------------------------------------------------------------------

function Intro({ journey }: { journey: Journey | null }) {
  return (
    <section className="sj-intro">
      <div className="sj-wrap">
        <p className="sj-eyebrow">One real trip · Lake Lucerne</p>
        <h2 className="sj-h-xl">
          Ride the <span className={journey ? 'sj-tn' : 'sj-ghost'}>{journey ? hhmm(journey.t0) : '00:00'}</span> to Flüelen.{' '}
          <span className="sj-soft">Scroll, and the boat moves.</span>
        </h2>
        <p className="sj-hint">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5v14" />
            <path d="m19 12-7 7-7-7" />
          </svg>
          Scroll to travel, or drag the trip in the panel.
        </p>
      </div>
    </section>
  );
}

// ---- 2 · The pinned journey ----------------------------------------------------------------------

const SKY = [
  [237, 243, 244],
  [242, 240, 233],
  [232, 219, 196],
];
const SUN = [
  [251, 248, 242],
  [246, 226, 186],
];
const mix = (a: number[], b: number[], f: number) => a.map((v, i) => Math.round(v + (b[i] - v) * f));
const rgb = (c: number[]) => `rgb(${c.join(',')})`;
const skyAt = (p: number) => rgb(p < 0.55 ? mix(SKY[0], SKY[1], p / 0.55) : mix(SKY[1], SKY[2], (p - 0.55) / 0.45));
const PLAY_MS = 26_000;
const MINI = { w: 100, h: 226 };

interface View {
  minute: number;
  tenths: number;
  idx: number;
  at: number; // index of the pier the boat is at, or -1
  next: number; // index of the next pier
}

function JourneyStage({ journey, shape, reduce }: { journey: Journey | null; shape: LakeShape | null; reduce: boolean }) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const sun = useRef<HTMLDivElement>(null);
  const far = useRef<SVGGElement>(null);
  const mid = useRef<SVGGElement>(null);
  const near = useRef<SVGGElement>(null);
  const boat = useRef<HTMLDivElement>(null);
  const dot = useRef<SVGCircleElement>(null);
  const passed = useRef<SVGPolylineElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const active = useActive(stage);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<View>({ minute: 0, tenths: 0, idx: 0, at: 0, next: 1 });
  const engine = useRef({ target: 0, cur: 0, playing: false, raf: 0, last: 0, fromSlider: false });

  const stops = useMemo(() => journey?.stops ?? [], [journey]);
  const rutli = stops.findIndex((stop) => stop.name === 'Rütli');
  const mini = useMemo(() => miniMapOf(shape, stops, MINI.w / MINI.h), [shape, stops]);

  // Which statement shows: Brunnen until just before the Rütli, then the Rütli, then Flüelen.
  const statementAt = useCallback(
    (T: number, p: number) => {
      if (!journey) return 0;
      if (rutli > 0) return T < stops[rutli].time - 1 ? 0 : p < 0.62 ? 1 : 2;
      return p < 0.45 ? 0 : 2;
    },
    [journey, rutli, stops],
  );

  const apply = useCallback(
    (p: number) => {
      const st = stage.current;
      if (st) {
        st.style.backgroundColor = skyAt(p);
        st.style.setProperty('--p', p.toFixed(4));
      }
      if (sun.current) sun.current.style.backgroundColor = rgb(mix(SUN[0], SUN[1], clamp((p - 0.4) / 0.6)));
      if (!reduce) {
        far.current?.setAttribute('transform', `translate(${(-p * 40).toFixed(1)} 0)`);
        mid.current?.setAttribute('transform', `translate(${(-p * 100).toFixed(1)} 0)`);
        near.current?.setAttribute('transform', `translate(${(-p * 190).toFixed(1)} 0)`);
      }
      if (!journey || stops.length < 2) return;
      const T = journey.t0 + p * (journey.t1 - journey.t0);
      let k = 0;
      while (k < stops.length - 2 && T > stops[k + 1].time) k++;
      const A = stops[k];
      const B = stops[k + 1];
      const f = clamp((T - A.time) / Math.max(1, B.time - A.time));
      const km = A.km + f * (B.km - A.km);
      boat.current?.style.setProperty('--f', (km / journey.km).toFixed(4));
      if (mini) {
        const a = mini.points[k];
        const b = mini.points[k + 1];
        const x = a.x + f * (b.x - a.x);
        const y = a.y + f * (b.y - a.y);
        dot.current?.setAttribute('cx', x.toFixed(1));
        dot.current?.setAttribute('cy', y.toFixed(1));
        passed.current?.setAttribute(
          'points',
          mini.points
            .slice(0, k + 1)
            .map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`)
            .concat(`${x.toFixed(1)},${y.toFixed(1)}`)
            .join(' '),
        );
      }
      const e = engine.current;
      if (slider.current && !e.fromSlider) slider.current.value = String(Math.round(p * 1000));
      const at = stops.findIndex((q) => Math.abs(q.time - T) < 0.6);
      const next: View = { minute: Math.floor(T + 1e-6), tenths: Math.round(km * 10), idx: statementAt(T, p), at, next: k + 1 };
      setView((prev) =>
        prev.minute === next.minute && prev.tenths === next.tenths && prev.idx === next.idx && prev.at === next.at && prev.next === next.next ? prev : next,
      );
    },
    [journey, stops, mini, reduce, statementAt],
  );

  const loop = useCallback(() => {
    const e = engine.current;
    e.raf = 0;
    const now = performance.now();
    const dt = Math.min(64, now - (e.last || now));
    e.last = now;
    if (e.playing) {
      e.target = Math.min(1, e.target + dt / PLAY_MS);
      if (e.target >= 1) {
        e.playing = false;
        setPlaying(false);
      }
    }
    const diff = e.target - e.cur;
    e.cur = reduce || Math.abs(diff) < 0.0004 ? e.target : e.cur + diff * Math.min(1, dt / 110);
    apply(e.cur);
    if (e.playing || e.cur !== e.target) e.raf = requestAnimationFrame(loop);
    else e.last = 0;
  }, [apply, reduce]);

  const kick = useCallback(() => {
    const e = engine.current;
    if (!e.raf) {
      e.last = performance.now();
      e.raf = requestAnimationFrame(loop);
    }
  }, [loop]);

  useEffect(() => () => cancelAnimationFrame(engine.current.raf), []);
  // Redraw when the data or the minimap arrive.
  useEffect(() => apply(engine.current.cur), [apply]);

  useScrollFrame((fromScroll) => {
    const e = engine.current;
    const p = pinnedProgress(section.current, stage.current);
    if (p == null) {
      if (e.playing) {
        e.playing = false;
        setPlaying(false);
      }
      return;
    }
    if (!fromScroll && e.playing) return;
    if (e.playing) {
      e.playing = false;
      setPlaying(false);
    }
    e.fromSlider = false;
    e.target = p;
    kick();
  });

  // Stop autoplay when the stage leaves the screen or the tab hides.
  useEffect(() => {
    if (!active && engine.current.playing) {
      engine.current.playing = false;
      setPlaying(false);
    }
  }, [active]);

  const togglePlay = () => {
    const e = engine.current;
    if (e.playing) {
      e.playing = false;
      setPlaying(false);
      return;
    }
    if (e.target >= 0.999) {
      e.target = 0;
      e.cur = 0;
    }
    e.fromSlider = false;
    e.playing = !reduce;
    if (reduce) e.target = 1;
    setPlaying(!reduce);
    kick();
  };

  const onSlide = (value: number) => {
    const e = engine.current;
    e.playing = false;
    setPlaying(false);
    e.fromSlider = true;
    e.target = value / 1000;
    kick();
  };

  const date = journey ? longDate(journey.date) : '';
  const statements = journey ? statementsOf(journey, rutli) : [];
  const atStop = view.at >= 0 ? stops[view.at] : null;
  const nextStop = stops[view.next];
  const pierLabel = atStop ? (view.at === 0 ? 'Leaving' : view.at === stops.length - 1 ? 'Arrived at' : 'Calling at') : 'Next pier';
  const pierShown = atStop ?? nextStop;
  const clock = journey ? hhmm(view.minute || journey.t0) : '';

  return (
    <section
      ref={section}
      className="sj-journey"
      aria-label={journey ? `The ${hhmm(journey.t0)} from Brunnen to Flüelen, ${date}` : 'A boat trip from Brunnen to Flüelen'}
    >
      <div ref={stage} className={`sj-stage${active ? '' : ' is-paused'}`} style={{ backgroundColor: rgb(SKY[0]) }}>
        <div ref={sun} className="sj-sun" aria-hidden="true" />

        <div className="sj-statements">
          {statements.map((s, i) => (
            <div key={s.eyebrow} className={`sj-statement${i === view.idx ? ' is-on' : i < view.idx ? ' is-before' : ''}`} aria-hidden={i !== view.idx}>
              <p className="sj-eyebrow">{s.eyebrow}</p>
              <p className="sj-big">{s.big}</p>
              <p className="sj-sub">{s.sub}</p>
            </div>
          ))}
          {!journey && (
            <div className="sj-statement is-on" aria-hidden="true">
              <p className="sj-skel" style={{ width: '9em', height: 14 }} />
              <p className="sj-skel" style={{ width: '70%', height: 56, marginTop: 14 }} />
              <p className="sj-skel" style={{ width: '50%', height: 18, marginTop: 18 }} />
            </div>
          )}
        </div>

        <svg className="sj-hills" aria-hidden="true" viewBox="0 0 1660 340" preserveAspectRatio="xMidYMax slice">
          <g ref={far}>
            <path
              fill="#C6D9DE"
              d="M-20 300 L60 250 L130 270 L210 190 L260 220 L330 140 L390 185 L450 160 L520 210 L600 170 L680 100 L740 160 L800 140 L880 200 L960 150 L1040 80 L1100 145 L1180 120 L1260 180 L1330 130 L1400 170 L1480 110 L1560 180 L1680 160 L1680 340 L-20 340 Z"
            />
            <path fill="#F2F0E9" d="M680 100 L702 122 L688 126 L674 118 L660 126 Z M1040 80 L1064 106 L1050 110 L1036 102 L1022 110 Z M1480 110 L1500 130 L1488 134 L1474 128 L1462 134 Z M330 140 L348 160 L334 162 L322 158 Z" />
          </g>
          <g ref={mid}>
            <path fill="#8DB2BD" d="M-20 320 C80 260 140 250 220 280 S360 210 440 250 S600 290 680 230 S820 190 900 260 S1060 280 1140 220 S1300 210 1380 270 S1560 260 1680 240 L1680 340 L-20 340 Z" />
          </g>
          <g ref={near}>
            <path fill="#3D6F80" d="M-40 340 L-40 250 C40 210 110 200 170 250 S280 320 380 330 L420 340 Z M1060 340 C1110 320 1150 250 1220 220 S1360 180 1440 230 S1600 250 1720 220 L1720 340 Z" />
          </g>
        </svg>

        <div className="sj-water">
          <svg className="sj-shimmer" aria-hidden="true" height="150">
            <defs>
              <pattern id="sj-ripples" width="240" height="150" patternUnits="userSpaceOnUse">
                <g stroke="#F2F0E9" strokeOpacity=".35" strokeWidth="1.5" strokeLinecap="round">
                  <path d="M20 18h70M150 30h40M60 64h50M180 76h40M110 112h60M10 132h30" />
                </g>
              </pattern>
            </defs>
            <rect width="100%" height="150" fill="url(#sj-ripples)" />
          </svg>
          {stops.map((q, i) => (
            <div
              key={q.id}
              className={`sj-pier${i % 2 ? ' is-low' : ''}${i === 0 ? ' is-first' : ''}${i === stops.length - 1 ? ' is-last' : ''}`}
              style={{ '--f': (q.km / (journey?.km || 1)).toFixed(4), opacity: q.time <= view.minute ? 1 : 0.6 } as CSSProperties}
            >
              <div className="sj-tick" />
              <div className="sj-pier-name">{q.name}</div>
              <div className="sj-pier-time sj-tn">{hhmm(q.time)}</div>
            </div>
          ))}
          <p className="sj-note">Drawing, not to scale. Piers spaced by distance.</p>
        </div>

        <div ref={boat} className="sj-boat" aria-hidden="true" style={{ '--f': 0 } as CSSProperties}>
          <div className="sj-wake" />
          <svg className="sj-bob" viewBox="0 0 160 52">
            <path d="M78 4v12" stroke="#16384A" strokeWidth="2" />
            <path d="M78 5h12v6H78z" fill="#16384A" />
            <path d="M34 34V22h86l8 12z" fill="#F2F0E9" stroke="#16384A" strokeWidth="1.5" />
            <path d="M50 22v-8h56l6 8z" fill="#F2F0E9" stroke="#16384A" strokeWidth="1.5" />
            <path d="M40 26h70" stroke="#16384A" strokeWidth="3" strokeDasharray="6 4" />
            <path d="M4 34h152l-12 14H16z" fill="#16384A" />
            <path d="M10 34V20" stroke="#16384A" strokeWidth="1.5" />
          </svg>
        </div>

        <div className="sj-readout">
          {journey ? (
            <>
              <p className="sj-rd-date">{date} · summer timetable</p>
              <div className="sj-rd-main">
                <div className="sj-rd-left">
                  <p className="sj-rd-clock sj-tn">{clock}</p>
                  <p className="sj-rd-route sj-tn">
                    Brunnen {hhmm(journey.t0)} → Flüelen {hhmm(journey.t1)}
                  </p>
                  <div className="sj-rd-facts">
                    <div>
                      <p className="sj-rd-label">Distance</p>
                      <p className="sj-rd-value sj-tn">
                        {(view.tenths / 10).toFixed(1)} km <span className="sj-rd-dim">of {journey.km.toFixed(1)}</span>
                      </p>
                    </div>
                    <div>
                      <p className="sj-rd-label">{pierLabel}</p>
                      <p className="sj-rd-value sj-tn">
                        {pierShown?.name} <span className="sj-rd-dim">{pierShown ? hhmm(pierShown.time) : ''}</span>
                      </p>
                    </div>
                  </div>
                </div>
                {mini && shape && <MiniMapView mini={mini} shape={shape} dot={dot} passed={passed} />}
              </div>
            </>
          ) : (
            <div aria-hidden="true">
              <p className="sj-skel sj-skel-dark" style={{ width: '70%', height: 14 }} />
              <p className="sj-skel sj-skel-dark" style={{ width: '50%', height: 64, marginTop: 12 }} />
              <p className="sj-skel sj-skel-dark" style={{ width: '60%', height: 14, marginTop: 14 }} />
              <p className="sj-skel sj-skel-dark" style={{ width: '40%', height: 28, marginTop: 18 }} />
            </div>
          )}
          <div className="sj-rd-controls">
            <button type="button" className="sj-ghost-btn" onClick={togglePlay} aria-label={playing ? 'Pause the trip' : 'Play the trip'} disabled={!journey}>
              {playing ? (
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                </svg>
              ) : (
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="6 3 20 12 6 21 6 3" />
                </svg>
              )}
            </button>
            <label className="sj-scrub-label">
              <span>Drag the trip</span>
              <input
                ref={slider}
                className="sj-scrub"
                type="range"
                min={0}
                max={1000}
                defaultValue={0}
                disabled={!journey}
                aria-valuetext={clock}
                onInput={(event) => onSlide(Number(event.currentTarget.value))}
              />
            </label>
          </div>
          <p className="sj-rd-foot">
            Times from the official timetable. Distance pier to pier in straight lines.<span className="sj-phone-only"> Drawing, not to scale.</span>
          </p>
        </div>
      </div>
    </section>
  );
}

function statementsOf(journey: Journey, rutli: number) {
  const { stops, t0, t1 } = journey;
  const date = longDate(journey.date);
  const first = stops[0];
  const last = stops[stops.length - 1];
  const between = stops.length - 2;
  const which = journey.isLast ? 'the day’s last direct boat from Brunnen to Flüelen' : `one of ${journey.count} direct boats from Brunnen to Flüelen that day`;
  const only = journey.onlyAllPiers ? `, and the only one calling at all ${countWord(between).toLowerCase()} piers on the way` : '';
  const list = [
    {
      eyebrow: `${first.name}, ${hhmm(t0)}`,
      big: journey.isLast ? 'The last boat to Flüelen.' : `The ${hhmm(t0)} to Flüelen.`,
      sub: `${date}, summer timetable: ${which}${only}, down the Urnersee.`,
    },
  ];
  if (rutli > 0) {
    list.push({
      eyebrow: `Rütli, ${hhmm(stops[rutli].time)}`,
      big: 'Only by boat, or on foot.',
      sub: 'By tradition, the Swiss Confederation was founded on this meadow. No road leads to it: you come by boat, or walk down from Seelisberg.',
    });
  }
  list.push({
    eyebrow: `${last.name}, ${hhmm(t1)}`,
    big: `${countWord(stops.length)} piers. ${t1 - t0} minutes.`,
    sub: 'Lacus shows every pier a boat calls at, from the official timetable, on twelve lakes.',
  });
  return list;
}

function MiniMapView({
  mini,
  shape,
  dot,
  passed,
}: {
  mini: NonNullable<ReturnType<typeof miniMapOf>>;
  shape: LakeShape;
  dot: RefObject<SVGCircleElement | null>;
  passed: RefObject<SVGPolylineElement | null>;
}) {
  const s = MINI.w / mini.view.w;
  const { x, y, w, h } = mini.view;
  const first = mini.points[0];
  return (
    <div className="sj-mini" role="img" aria-label="Lake Lucerne’s Urnersee arm, with the trip’s route">
      <div
        className="sj-mini-water"
        style={{ ...lakeMaskStyle(shape), width: shape.W * s, height: shape.H * s, left: -x * s, top: -y * s }}
      />
      <svg viewBox={`${x} ${y} ${w} ${h}`} width={MINI.w} height={MINI.h} aria-hidden="true">
        <polyline points={mini.points.map((q) => `${q.x},${q.y}`).join(' ')} fill="none" stroke="rgba(242,240,233,.5)" strokeWidth={3 / s} strokeDasharray={`${6 / s} ${6 / s}`} />
        <polyline ref={passed} points={`${first.x},${first.y}`} fill="none" stroke="#F2F0E9" strokeWidth={4 / s} strokeLinejoin="round" strokeLinecap="round" />
        {mini.points.map((q, i) => (
          <circle key={i} cx={q.x} cy={q.y} r={5 / s} fill="#1D4459" stroke="#F2F0E9" strokeWidth={2 / s} />
        ))}
        <circle ref={dot} cx={first.x} cy={first.y} r={9 / s} fill="#F2F0E9" stroke="#4A90A4" strokeWidth={4 / s} />
      </svg>
    </div>
  );
}

// ---- 3 · How often: summer, winter, today --------------------------------------------------------

type Season = 'summer' | 'winter' | 'today';
const AXIS = [360, 600, 840, 1080, 1320];
const axisLeft = (m: number) => clamp((m - 360) / 960) * 100;

function Seasons({ journey, days }: { journey: Journey | null; days: Record<Season, LakeDay | null> }) {
  const [season, setSeason] = useState<Season>('summer');
  const day = days[season];
  const legs = useMemo(() => legsOf(day), [day]);
  const count = useRef<HTMLParagraphElement>(null);
  const shown = useRevealed(count);
  const lake = LAKE_LIST.find((l) => l.id === LAKE);
  const from = findPierInLake(LAKE, journey?.stops[0].id) ?? null;
  const to = findPierInLake(LAKE, journey?.stops[journey.stops.length - 1].id) ?? null;
  const isToday = season === 'today';

  return (
    <section className="sj-seasons">
      <div className="sj-wrap">
        <p className="sj-ask">How often does this boat run?</p>
        <div className="sj-segs" role="group" aria-label="Day">
          {(['summer', 'winter', 'today'] as Season[]).map((s) => (
            <button key={s} type="button" className={`sj-seg${season === s ? ' is-on' : ''}`} aria-pressed={season === s} onClick={() => setSeason(s)}>
              {s === 'summer' ? 'Summer' : s === 'winter' ? 'Winter' : 'Today'}
            </button>
          ))}
        </div>
        <div className="sj-freq">
          <p ref={count} className={`sj-count sj-tn${shown ? ' is-in' : ''}`} aria-live="polite">
            {day ? legs.length : <span className="sj-ghost">0</span>}
          </p>
          <div>
            <p className="sj-h-l">
              {!day
                ? '\u00a0'
                : legs.length === 0
                  ? `No direct boat from Brunnen to Flüelen ${isToday ? 'today' : 'that day'}.`
                  : legs.length === 1
                    ? `boat from Brunnen to Flüelen, ${isToday ? 'today' : 'all day'}.`
                    : `boats from Brunnen to Flüelen ${isToday ? 'today' : 'in one day'}.`}
            </p>
            <p className="sj-freq-date">{day ? `${longDate(day.date)}, from the official timetable.` : '\u00a0'}</p>
          </div>
        </div>
        <div className="sj-axis" key={season}>
          {AXIS.map((m) => (
            <span key={m} className="sj-axis-label sj-tn" style={{ left: `${axisLeft(m)}%` }}>
              {hhmm(m)}
            </span>
          ))}
          {legs.map((leg, i) => (
            <div key={leg.trip.id + leg.dep} className={`sj-fdot${i % 2 ? ' is-low' : ''}`} style={{ left: `${axisLeft(leg.dep)}%`, animationDelay: `${i * 70}ms` }}>
              <div className="sj-fdot-time sj-tn">{hhmm(leg.dep)}</div>
              <div className="sj-fdot-mark" />
            </div>
          ))}
        </div>
        <div className="sj-cta-row">
          <a className="sj-gold" href={searchHref(LAKE, from, to)}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            Search Brunnen to Flüelen
          </a>
          <p className="sj-cta-note">Lacus knows the season: you only see the boats that run on your day.</p>
        </div>
        {journey && (
          <nav className="sj-links" aria-label="More about this trip">
            <p>
              <span className="sj-links-label">Every pier on this trip has its own page: </span>
              {journey.stops.map((q, i) => (
                <span key={q.id}>
                  <Link to={pierPagePath(q.id)}>{q.name}</Link>
                  {i < journey.stops.length - 1 ? ' · ' : ''}
                </span>
              ))}
            </p>
            <p>
              <Link to={guidePathIn(LAKE, 'en')}>{lake ? `Read the ${lake.name} guide` : 'Read the lake guide'}</Link>
              <span aria-hidden="true"> · </span>
              <Link to={pagePathIn('planner', 'en')}>Popular boat trips on all twelve lakes</Link>
            </p>
          </nav>
        )}
      </div>
    </section>
  );
}

// ---- 4 · A line lit by scrolling ------------------------------------------------------------------

function pierCount(): number {
  const ids = new Set<string>();
  for (const lake of LAKE_LIST) for (const pier of getPiers(lake.id)) ids.add(pier.id);
  return ids.size;
}

function Manifesto({ reduce }: { reduce: boolean }) {
  const words = useMemo(() => `Twelve lakes. ${pierCount()} piers. Every boat that runs today, from the official timetables, in one calm search.`.split(' '), []);
  const box = useRef<HTMLParagraphElement>(null);
  const spans = useRef<(HTMLSpanElement | null)[]>([]);

  useScrollFrame(() => {
    const el = box.current;
    if (!el) return;
    const vh = window.innerHeight;
    const r = el.getBoundingClientRect();
    if (r.bottom < -vh || r.top > vh * 2) return;
    for (const span of spans.current) {
      if (!span) continue;
      const top = span.getBoundingClientRect().top;
      const a = reduce ? 1 : clamp((vh * 0.9 - top) / (vh * 0.28));
      const alpha = (0.2 + 0.8 * a).toFixed(2);
      if (span.dataset.a !== alpha) {
        span.dataset.a = alpha;
        span.style.color = `rgba(242,240,233,${alpha})`;
      }
    }
  });

  return (
    <section className="sj-manifesto">
      <div className="sj-wrap">
        <p className="sj-eyebrow sj-on-dark">What Lacus is</p>
        <p ref={box} className="sj-manif">
          {words.map((word, i) => (
            <span
              key={i}
              ref={(el) => {
                spans.current[i] = el;
              }}
            >
              {word}{' '}
            </span>
          ))}
        </p>
        <p className="sj-manif-sub">
          From the official Swiss timetable data, refreshed three times a day, with the operators’ disruption messages read every hour. In English, German, French, Italian and more.
        </p>
      </div>
    </section>
  );
}

// ---- 5 · How Lacus works -------------------------------------------------------------------------

const STEPS = [
  ['Pick two piers', 'Type a few letters and the piers appear, best match first. Only piers with a boat between them on your day are offered.'],
  ['See every trip', 'Direct boats and trips with a change, from the time you choose, each with its times, its piers and a status dot.'],
  ['Buy at the operator', 'Open a trip to see every pier it calls at. Buy ticket opens the operator’s own shop; Lacus books nothing.'],
];
const TARGET = 'Flüelen';

function Steps({ journey, summer, reduce }: { journey: Journey | null; summer: LakeDay | null; reduce: boolean }) {
  const pinned = useMedia('(min-width: 960px) and (min-height: 700px)');
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const active = useActive(stage);
  const [step, setStep] = useState(0);
  const [touched, setTouched] = useState(false);
  const [tick, setTick] = useState(0);

  useScrollFrame(() => {
    if (!pinned) return;
    const p = pinnedProgress(section.current, stage.current);
    if (p == null) return;
    const next = p < 0.34 ? 0 : p < 0.67 ? 1 : 2;
    setStep((prev) => (prev === next ? prev : next));
  });

  // Not pinned (phones, short screens): the steps take turns while in view, until one is tapped.
  useEffect(() => {
    if (pinned || touched || reduce || !active) return;
    const id = window.setInterval(() => setStep((s) => (s + 1) % 3), 6000);
    return () => window.clearInterval(id);
  }, [pinned, touched, reduce, active]);

  // The typing in the first step.
  useEffect(() => {
    setTick(0);
    if (step !== 0 || reduce || !active) return;
    const id = window.setInterval(() => setTick((t) => t + 1), 120);
    return () => window.clearInterval(id);
  }, [step, reduce, active]);

  const pick = (i: number) => {
    setTouched(true);
    if (pinned && section.current && stage.current) {
      const top = window.scrollY + section.current.getBoundingClientRect().top;
      const span = section.current.offsetHeight - stage.current.offsetHeight;
      window.scrollTo({ top: top + span * (i / 3 + 0.16), behavior: reduce ? 'auto' : 'smooth' });
    }
    setStep(i);
  };

  const legs = useMemo(() => legsOf(summer), [summer]);
  const results = legs.filter((leg) => leg.dep >= 14 * 60).slice(0, 4);
  const n = reduce ? TARGET.length : Math.min(TARGET.length, Math.floor((tick % 60) / 4));
  const typed = TARGET.slice(0, n);
  const onTrip = journey ? journey.stops.slice(1).map((q) => q.name) : [];
  const suggest = n === 0 ? onTrip.slice(0, 3) : onTrip.filter((name) => name.toLowerCase().startsWith(typed.toLowerCase())).slice(0, 3);
  const shortDate = journey ? longDate(journey.date, true) : '';
  const phoneLabels = [
    'Lacus search: from Brunnen, typing Flüelen as the destination',
    `Lacus results: ${results.length} trips from Brunnen to Flüelen after 14:00`,
    journey ? `Lacus trip: the ${hhmm(journey.t0)} from Brunnen with every pier to Flüelen and a Buy ticket button` : 'Lacus trip',
  ];

  return (
    <section ref={section} className={`sj-steps${pinned ? ' is-pinned' : ''}`} aria-label="How Lacus works">
      <div ref={stage} className={`sj-steps-stage${active ? '' : ' is-paused'}`}>
        <div className="sj-wrap sj-steps-grid">
          <div className="sj-frame">
            <span aria-hidden="true" className="sj-corner sj-c-tl" />
            <span aria-hidden="true" className="sj-corner sj-c-tr" />
            <span aria-hidden="true" className="sj-corner sj-c-bl" />
            <span aria-hidden="true" className="sj-corner sj-c-br" />
            <div className="sj-phone" role="img" aria-label={phoneLabels[step]}>
              <div className="sj-phone-bar">
                <img src={LOGO_SRC} alt="" width="24" height="24" />
                <span>Lacus</span>
              </div>
              <div className="sj-phone-body">
                <p className="sj-phone-lake">Lake Lucerne</p>
                <p className="sj-phone-find">Find your trip</p>

                {step === 0 && (
                  <div className="sj-rise" key="s0">
                    <div className="sj-card sj-form">
                      <div className="sj-form-row">
                        <span className="sj-form-label">From</span>
                        <div className="sj-form-value">Brunnen</div>
                      </div>
                      <div className="sj-form-row">
                        <span className="sj-form-label">To</span>
                        <div className="sj-form-value">
                          {typed}
                          <span className="sj-caret" />
                        </div>
                        <SwapIcon className="sj-form-swap" />
                      </div>
                    </div>
                    <div className="sj-card sj-suggest">
                      {suggest.map((name) => (
                        <div key={name} className={n > 0 ? 'is-hit' : ''}>
                          {n > 0 ? (
                            <>
                              <b>{name.slice(0, n)}</b>
                              {name.slice(n)}
                            </>
                          ) : (
                            name
                          )}
                        </div>
                      ))}
                    </div>
                    <p className="sj-when">
                      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect width="18" height="18" x="3" y="4" rx="2" />
                        <path d="M16 2v4M8 2v4M3 10h18" />
                      </svg>
                      {shortDate} · 14:00
                    </p>
                  </div>
                )}

                {step === 1 && (
                  <div key="s1">
                    <div className="sj-summary">
                      Brunnen
                      <SwapIcon />
                      Flüelen <span>{shortDate.slice(0, -5)}</span>
                    </div>
                    {results.map((leg, i) => (
                      <ResultCard key={leg.trip.id} leg={leg} delay={i * 90} />
                    ))}
                  </div>
                )}

                {step === 2 && journey && (
                  <div key="s2" className="sj-rise">
                    <div className="sj-card sj-trip">
                      <div className="sj-trip-head">
                        <span className="sj-status" />
                        <span>Brunnen → Flüelen</span>
                      </div>
                      <p className="sj-trip-date">{longDate(journey.date)}</p>
                      {journey.stops.map((q, i) => (
                        <div key={q.id} className="sj-call">
                          <span className="sj-tn">{hhmm(q.time)}</span>
                          <span className={`sj-call-mark${i === 0 || i === journey.stops.length - 1 ? ' is-end' : ''}`} />
                          <span>{q.name}</span>
                        </div>
                      ))}
                    </div>
                    <div className="sj-buy" aria-hidden="true">
                      Buy ticket
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M15 3h6v6" />
                        <path d="M10 14 21 3" />
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                      </svg>
                    </div>
                    <p className="sj-buy-note">Opens the operator’s shop. Lacus books nothing.</p>
                  </div>
                )}
              </div>
            </div>
            <p className="sj-phone-caption">{journey ? `Example screen with the real timetable of ${longDate(journey.date).replace(/^\w+ /, '')}` : '\u00a0'}</p>
          </div>

          <div className="sj-steps-text">
            <p className="sj-numeral sj-tn" aria-hidden="true">
              {String(step + 1).padStart(2, '0')}
            </p>
            <h2 className="sj-step-title">{STEPS[step][0]}</h2>
            <p className="sj-step-text">{STEPS[step][1]}</p>
            <div className="sj-step-btns">
              {STEPS.map(([label], i) => (
                <button key={label} type="button" className={`sj-step-btn${i === step ? ' is-on' : ''}`} aria-pressed={i === step} onClick={() => pick(i)}>
                  <span className="sj-tn">{String(i + 1).padStart(2, '0')}</span>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ResultCard({ leg, delay }: { leg: Leg; delay: number }) {
  return (
    <div className="sj-card sj-result sj-rise" style={{ animationDelay: `${delay}ms` }}>
      <div className="sj-result-top">
        <span className="sj-status" />
        <span className="sj-result-kind">
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#16384A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 10.189V14" />
            <path d="M12 2v3" />
            <path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6" />
            <path d="M19.38 20A11.6 11.6 0 0 0 21 14l-8.188-3.639a2 2 0 0 0-1.624 0L3 14a11.6 11.6 0 0 0 2.81 7.76" />
          </svg>
        </span>
        <span className="sj-result-dur">{leg.arr - leg.dep} min</span>
      </div>
      <p className="sj-result-times sj-tn">
        {hhmm(leg.dep)} <span>→</span> {hhmm(leg.arr)}
      </p>
      <p className="sj-result-via">{leg.between === 1 ? '1 pier on the way' : `${leg.between} piers on the way`}</p>
    </div>
  );
}

function SwapIcon({ className }: { className?: string }) {
  return (
    <svg className={className} aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4A90A4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 3 4 7l4 4" />
      <path d="M4 7h16" />
      <path d="m16 21 4-4-4-4" />
      <path d="M20 17H4" />
    </svg>
  );
}

// ---- 6 · The apps --------------------------------------------------------------------------------

function Apps() {
  const box = useRef<HTMLDivElement>(null);
  const shown = useRevealed(box);
  return (
    <section className="sj-apps" style={{ backgroundImage: `url("${BASE}lakes/lake-lucerne-dark.jpg")` }}>
      <div className="sj-apps-shade">
        <div ref={box} className={`sj-wrap sj-slide${shown ? ' is-in' : ''}`}>
          <h2 className="sj-h-xl">The whole lake, in your pocket.</h2>
          <p className="sj-apps-text">Pick piers on the 3D map and browse the special cruises in the Lacus app for iPhone and Android. Free, coming soon.</p>
          <StoreBadges tone="dark" className="sj-badges" />
        </div>
      </div>
    </section>
  );
}
