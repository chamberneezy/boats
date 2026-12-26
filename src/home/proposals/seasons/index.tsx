// Proposal F, "Summer and winter" (canvas R06, Season scrubber): a big summer/winter switch that
// cross-fades Lake Lucerne's day and evening photos and recounts the real numbers of two real
// Wednesdays from the published timetable (trips, piers served, busiest hour, first and last boat),
// with rolling counters, a departures-per-hour chart you can scrub, and the boats of that day moving
// on the lake's true shape. Below: questions the timetable answers, themed evenings (app), the twelve
// lakes with their own summer/winter counts, and the apps.
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router';
import { StoreBadges } from '../../../components/StoreBadges';
import { guidePathIn } from '../../../i18n/i18n';
import { getPiers } from '../../../piers';
import { pierPagePath } from '../../../places';
import { searchHref } from '../../data';
import { hhmm, lakeMaskStyle, LAKE_LIST, lakePhoto, positionAt, project, useLakeShape, type LakeDay } from '../kit';
import { dayMonth, longDate, monthName, quietHours, shortDate, statsOf, useIndex, useSeasonDays, type DayStats, type Season } from './data';
import './style.css';

const LAKE = 'lake-lucerne';
const BASE = import.meta.env.BASE_URL;

// ---- small hooks ---------------------------------------------------------------------------------

function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduce(query.matches);
    query.addEventListener('change', on);
    return () => query.removeEventListener('change', on);
  }, []);
  return reduce;
}

/** Whether the element is on screen now (`once`: stays true after the first time). */
function useInView<T extends Element>(margin = '0px', once = false): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting && once) io.disconnect();
      },
      { rootMargin: margin, threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [margin, once]);
  return [ref, inView];
}

function usePageVisible(): boolean {
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden);
  useEffect(() => {
    const on = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return visible;
}

// ---- rolling digits ------------------------------------------------------------------------------

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** A number or time whose digits roll like an odometer when it changes. `armed` false shows zeros. */
function Roll({ text, armed = true, className = '' }: { text: string; armed?: boolean; className?: string }) {
  const shown = armed ? text : text.replace(/\d/g, '0');
  const chars = shown.split('');
  return (
    <span className={`pp-seasons-roll ${className}`}>
      <span className="pp-seasons-sr">{text}</span>
      <span aria-hidden="true" className="pp-seasons-roll-row">
        {chars.map((c, i) => {
          const fromRight = chars.length - i;
          if (!/\d/.test(c)) {
            return (
              <span key={`s${fromRight}`} className="pp-seasons-roll-sep">
                {c}
              </span>
            );
          }
          return (
            <span key={`d${fromRight}`} className="pp-seasons-roll-col">
              <span className="pp-seasons-roll-strip" style={{ '--d': Number(c), transitionDelay: `${(fromRight - 1) * 70}ms` } as React.CSSProperties}>
                {DIGITS.map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}

// ---- time axes -------------------------------------------------------------------------------------

/** Labels every three hours from the start; the end hour only when it isn't crowding the last one. */
function axisHours(startH: number, endH: number): number[] {
  const out: number[] = [];
  for (let h = startH; h <= endH; h += 3) out.push(h);
  if (endH - out[out.length - 1] >= 2) out.push(endH);
  return out;
}

/** A label at fraction f of the axis: centred, but kept inside at both ends. */
const axisStyle = (f: number): React.CSSProperties => ({ left: `${f * 100}%`, transform: f <= 0.02 ? 'none' : f >= 0.98 ? 'translateX(-100%)' : 'translateX(-50%)' });

// ---- season controls -----------------------------------------------------------------------------

function SunIcon() {
  return (
    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function SnowIcon() {
  return (
    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12h20M12 2v20M20 16l-4-4 4-4M4 8l4 4-4 4M16 4l-4 4-4-4M8 20l4-4 4 4" />
    </svg>
  );
}

function SeasonChips({ season, pick, label, tone }: { season: Season; pick: (s: Season) => void; label: string; tone: 'light' | 'dark' }) {
  return (
    <div role="group" aria-label={label} className={`pp-seasons-chips is-${tone}`}>
      {(['summer', 'winter'] as Season[]).map((s) => (
        <button key={s} type="button" aria-pressed={season === s} onClick={() => pick(s)} className={season === s ? 'is-on' : ''}>
          {s === 'summer' ? 'Summer' : 'Winter'}
        </button>
      ))}
    </div>
  );
}

// ---- the day player: departures per hour (scrubbable) and the boats on the lake ---------------------

interface Frame {
  startH: number;
  endH: number;
  maxBar: number;
}

function DayPlayer({
  day,
  stats,
  frame,
  allStops,
  running,
  onScrub,
  reduce,
}: {
  day: LakeDay;
  stats: DayStats;
  frame: Frame;
  allStops: LakeDay['stops'];
  running: boolean;
  onScrub: () => void;
  reduce: boolean;
}) {
  const { startH, endH, maxBar } = frame;
  const span = (endH - startH) * 60;
  const [t, setT] = useState(() => Math.min(endH * 60 - 1, Math.max(startH * 60, 13 * 60 + 10)));
  const shape = useLakeShape(LAKE);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setT((v) => (v + 1 >= endH * 60 ? startH * 60 : v + 1)), 90);
    return () => window.clearInterval(id);
  }, [running, startH, endH]);

  // Scrubbing: a horizontal drag sets the clock; the page still scrolls vertically (touch-action: pan-y).
  const bars = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const setFromX = (clientX: number) => {
    const rect = bars.current?.getBoundingClientRect();
    if (!rect) return;
    const f = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    setT(Math.round(startH * 60 + f * (span - 1)));
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    onScrub();
    setFromX(e.clientX);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragging.current) setFromX(e.clientX);
  };
  const up = () => {
    dragging.current = false;
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, PageUp: 60, PageDown: -60 }[e.key];
    let next: number | null = step === undefined ? null : t + step;
    if (e.key === 'Home') next = startH * 60;
    if (e.key === 'End') next = endH * 60 - 1;
    if (next === null) return;
    e.preventDefault();
    onScrub();
    setT(Math.min(endH * 60 - 1, Math.max(startH * 60, next)));
  };

  const curH = Math.floor(t / 60);
  const hours = Array.from({ length: endH - startH }, (_, i) => startH + i);
  const ticks = axisHours(startH, endH);

  // Boats at the clock's minute, placed on the true shape.
  const at = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    if (shape) allStops.forEach((s) => map.set(s.id, project(shape, s.lat, s.lon)));
    return map;
  }, [shape, allStops]);
  const served = useMemo(() => new Set(day.stops.map((s) => s.id)), [day]);
  const boats: { id: string; x: number; y: number; moving: boolean }[] = [];
  if (shape) {
    for (const trip of day.trips) {
      const p = positionAt(trip, t);
      if (!p) continue;
      const a = at.get(p.from);
      const b = at.get(p.to);
      if (!a || !b) continue;
      boats.push({ id: trip.id, x: a.x + (b.x - a.x) * p.t, y: a.y + (b.y - a.y) * p.t, moving: p.from !== p.to });
    }
  }
  const moving = boats.filter((b) => b.moving).length;

  const peakLabel =
    stats.peakHours.length > 1
      ? `hours, tied: ${stats.peakHours.slice(0, -1).map((h) => hhmm(h * 60)).join(', ')} and ${hhmm(stats.peakHours[stats.peakHours.length - 1] * 60)}`
      : stats.peakHours.length
        ? `${hhmm(stats.peakHours[0] * 60)} to ${hhmm(stats.peakHours[0] * 60 + 60)}`
        : '';
  const gaps = quietHours(stats);
  const note = [
    peakLabel && `Busiest ${peakLabel}.`,
    stats.last && `The last departure leaves ${stats.last.from} at ${hhmm(stats.last.at)}.`,
    gaps.length > 0 && `No departure ${gaps.map(([a, b]) => `between ${hhmm(a * 60)} and ${hhmm(b * 60)}`).join(', or ')}.`,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="pp-seasons-player">
      <div className="pp-seasons-chart">
        <div className="pp-seasons-chart-head">
          <span>Departures per hour, all piers</span>
          <span className="pp-seasons-clock">{hhmm(t)}</span>
        </div>
        <div
          ref={bars}
          className="pp-seasons-bars"
          role="slider"
          tabIndex={0}
          aria-label="Time of day: drag or use the arrow keys"
          aria-valuemin={startH * 60}
          aria-valuemax={endH * 60 - 1}
          aria-valuenow={t}
          aria-valuetext={hhmm(t)}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={key}
        >
          {hours.map((h, i) => {
            const v = stats.hours[h] ?? 0;
            const tone = h === curH ? 'is-now' : h < curH ? 'is-past' : '';
            return (
              <div key={h} className="pp-seasons-bar-col">
                <span className="pp-seasons-bar-top">{stats.peakHours[0] === h ? v : ''}</span>
                <div className={`pp-seasons-bar ${tone}`} style={{ height: `${v ? Math.max(3, (v / maxBar) * 88) : 0}%`, transitionDelay: reduce ? '0ms' : `${i * 35}ms` }} />
              </div>
            );
          })}
          <div className="pp-seasons-cursor" style={{ left: `${((t - startH * 60) / span) * 100}%` }} aria-hidden="true" />
        </div>
        <div className="pp-seasons-axis" aria-hidden="true">
          {ticks.map((h, i) => (
            <span key={h} className={i % 2 ? 'is-minor' : ''} style={axisStyle((h - startH) / (endH - startH))}>
              {String(h).padStart(2, '0')}
            </span>
          ))}
        </div>
        <p className="pp-seasons-chart-note">{note}</p>
      </div>

      <figure className="pp-seasons-map">
        <div className="pp-seasons-map-card">
          {shape ? (
            <div
              className="pp-seasons-map-frame"
              style={{ aspectRatio: `${shape.W} / ${shape.H}` }}
              role="img"
              aria-label={`Lake Lucerne at ${hhmm(t)} on ${longDate(day.date)}: ${moving} ${moving === 1 ? 'boat' : 'boats'} between piers`}
            >
              <div className="pp-seasons-water" style={lakeMaskStyle(shape)} />
              {allStops.map((s) => {
                const p = at.get(s.id);
                if (!p || p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) return null;
                return <span key={s.id} className={`pp-seasons-pier ${served.has(s.id) ? 'is-on' : ''}`} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} />;
              })}
              {boats.map((b) => (
                <span key={b.id} className={`pp-seasons-boat ${b.moving ? 'is-moving' : ''}`} style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%` }} />
              ))}
            </div>
          ) : (
            <div className="pp-seasons-map-frame is-loading" style={{ aspectRatio: '1310 / 1127' }} />
          )}
        </div>
        <figcaption>
          <span className="pp-seasons-strong">
            {hhmm(t)} · {moving} {moving === 1 ? 'boat' : 'boats'} between piers
          </span>
          <span>Boats drawn in straight lines between piers</span>
        </figcaption>
      </figure>
    </div>
  );
}

// ---- 1 · the season stage ------------------------------------------------------------------------

function Stage({
  season,
  pick,
  days,
  stats,
  status,
  reduce,
  playing,
  setPlaying,
  auto,
}: {
  season: Season;
  pick: (s: Season) => void;
  days: Record<Season, LakeDay> | null;
  stats: Record<Season, DayStats> | null;
  status: 'loading' | 'ready' | 'none';
  reduce: boolean;
  playing: boolean;
  setPlaying: (p: boolean) => void;
  auto: boolean;
}) {
  const [ref, inView] = useInView<HTMLElement>('0px');
  const visible = usePageVisible();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (inView && stats) setArmed(true);
  }, [inView, stats]);

  const totalPiers = getPiers(LAKE).length;
  const s = stats?.[season];
  const summer = season === 'summer';
  const frame = useMemo<Frame | null>(() => {
    if (!stats) return null;
    const both = [stats.summer, stats.winter];
    const firsts = both.flatMap((x) => (x.first ? [x.first.at] : []));
    const startH = Math.min(6, ...firsts.map((m) => Math.floor(m / 60)));
    const endH = Math.min(30, Math.max(24, ...both.map((x) => Math.ceil(x.end / 60))));
    return { startH, endH, maxBar: Math.max(1, ...both.map((x) => x.peak)) };
  }, [stats]);
  const allStops = useMemo(() => {
    if (!days) return [];
    const map = new Map(days.summer.stops.map((x) => [x.id, x]));
    days.winter.stops.forEach((x) => map.set(x.id, x));
    return [...map.values()];
  }, [days]);

  const pickByHand = (x: Season) => pick(x);
  const note = reduce ? 'Drag the chart to move the clock' : auto && playing ? 'Switches by itself until you choose' : playing ? 'The clock runs through the day' : 'Paused · drag the chart to move the clock';

  return (
    <section ref={ref} aria-labelledby="pp-seasons-h" className="pp-seasons-stage">
      <img className={`pp-seasons-photo ${summer ? 'is-on' : ''}`} src={`${BASE}lakes/lake-lucerne.jpg`} alt="" aria-hidden="true" />
      <img className={`pp-seasons-photo ${summer ? '' : 'is-on'}`} src={`${BASE}lakes/lake-lucerne-dark.jpg`} alt="" aria-hidden="true" />
      <div className="pp-seasons-shade" aria-hidden="true" />
      <div className="pp-seasons-wrap pp-seasons-stage-inner">
        <div className="pp-seasons-stage-grid">
          <div>
            <p className="pp-seasons-eyebrow">Lake Lucerne · two real Wednesdays</p>
            <h2 id="pp-seasons-h" className="pp-seasons-big">
              One lake.
              <br />
              Two timetables.
            </h2>
            <p className="pp-seasons-lede">Boats follow the seasons. Flip between a summer and a winter Wednesday and watch the day change. Every number here is from the operators’ published timetable.</p>
          </div>
          <div className="pp-seasons-controls">
            <div className="pp-seasons-seg" role="group" aria-label="Season">
              <span className="pp-seasons-thumb" aria-hidden="true" style={{ transform: `translateX(${summer ? 0 : 100}%)` }} />
              {(['summer', 'winter'] as Season[]).map((x) => (
                <button key={x} type="button" aria-pressed={season === x} onClick={() => pickByHand(x)} className={season === x ? 'is-on' : ''}>
                  {x === 'summer' ? <SunIcon /> : <SnowIcon />}
                  <span className="pp-seasons-seg-text">
                    <span className="pp-seasons-seg-name">{x === 'summer' ? 'Summer' : 'Winter'}</span>
                    <span className="pp-seasons-seg-date">{days ? shortDate(days[x].date) : 'Loading'}</span>
                  </span>
                </button>
              ))}
            </div>
            <div className="pp-seasons-play">
              {!reduce && (
                <button type="button" className="pp-seasons-ghost-icon" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause the clock and the season switching' : 'Play the clock'}>
                  {playing ? (
                    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <rect x="6" y="4" width="4" height="16" rx="1" />
                      <rect x="14" y="4" width="4" height="16" rx="1" />
                    </svg>
                  ) : (
                    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
                      <path d="M7 4l13 8-13 8z" />
                    </svg>
                  )}
                </button>
              )}
              <span>{note}</span>
            </div>
          </div>
        </div>

        {status === 'none' ? null : (
          <div className={`pp-seasons-stats ${s ? '' : 'is-loading'}`} aria-live="polite">
            <div>
              <Roll className="pp-seasons-giant" text={String(s?.trips ?? 0)} armed={armed} />
              <p className="pp-seasons-stat-lede">{s && days ? `trips on ${longDate(days[season].date)}, ${season} timetable` : 'Reading the timetable'}</p>
            </div>
            <div className="pp-seasons-stat-grid">
              <div className="pp-seasons-stat">
                <Roll className="pp-seasons-mid" text={String(s?.piers ?? 0)} armed={armed} />
                <div>piers with boats, of {totalPiers}</div>
              </div>
              <div className="pp-seasons-stat">
                <Roll className="pp-seasons-mid" text={String(s?.peak ?? 0)} armed={armed} />
                <div>departures in the busiest hour{s?.peakHours.length ? `, ${hhmm(s.peakHours[0] * 60)}` : ''}</div>
              </div>
              <div className="pp-seasons-stat">
                <Roll className="pp-seasons-mid" text={hhmm(s?.first?.at ?? 0)} armed={armed} />
                <div>{s?.first ? `first boat, ${s.first.from} to ${s.first.to}` : 'first boat'}</div>
              </div>
              <div className="pp-seasons-stat">
                <Roll className="pp-seasons-mid" text={hhmm(s?.last?.at ?? 0)} armed={armed} />
                <div>{s?.last ? `last departure, from ${s.last.from}` : 'last departure'}</div>
              </div>
            </div>
          </div>
        )}

        {days && stats && frame && (
          <DayPlayer
            key="player"
            day={days[season]}
            stats={stats[season]}
            frame={frame}
            allStops={allStops}
            running={playing && !reduce && inView && visible}
            onScrub={() => setPlaying(false)}
            reduce={reduce}
          />
        )}

        <div className="pp-seasons-cta-row">
          <Link className="pp-seasons-cta" to={searchHref(LAKE)}>
            Search trips on Lake Lucerne
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </Link>
          <span>Lacus rebuilds the timetables of all twelve lakes at 06:00, 12:00 and 18:00, Swiss time.</span>
        </div>
      </div>
    </section>
  );
}

// ---- 2 · ask the timetable -----------------------------------------------------------------------

function Ask({ season, pick, days, stats, frame }: { season: Season; pick: (s: Season) => void; days: Record<Season, LakeDay>; stats: Record<Season, DayStats>; frame: { startH: number; endH: number } }) {
  const [ref, inView] = useInView<HTMLElement>('0px 0px -15% 0px', true);
  const piers = getPiers(LAKE);
  const vitz = piers.find((p) => p.name === 'Vitznau');
  const rutli = piers.find((p) => p.name === 'Rütli');
  const other: Season = season === 'summer' ? 'winter' : 'summer';
  const month = (x: Season) => monthName(days[x].date);
  const list = (x: Season, id?: string) => (id ? stats[x].from(id) : []);
  const v = list(season, vitz?.id);
  const vOther = list(other, vitz?.id);
  const span = (frame.endH - frame.startH) * 60;
  const left = (m: number) => `${Math.min(100, Math.max(0, ((m - frame.startH * 60) / span) * 100))}%`;
  const firstOf = (x: Season) => stats[x].first;
  const f = firstOf(season);
  const fo = firstOf(other);
  const r = list(season, rutli?.id).length;
  const ro = list(other, rutli?.id).length;
  if (!vitz || (v.length === 0 && vOther.length === 0)) return null;

  const tickHours = axisHours(frame.startH, frame.endH);

  return (
    <section ref={ref} aria-labelledby="pp-seasons-q" className={`pp-seasons-ask ${inView ? 'is-in' : ''}`}>
      <div className="pp-seasons-wrap pp-seasons-pad">
        <p className="pp-seasons-eyebrow is-dark">Ask the timetable</p>
        <h2 id="pp-seasons-q" className="pp-seasons-question pp-seasons-rise">
          When does the last boat leave{' '}
          <Link to={pierPagePath(vitz.id)} className="pp-seasons-inline">
            Vitznau
          </Link>
          ?
        </h2>
        <div className="pp-seasons-answer">
          {v.length ? <Roll className="pp-seasons-giant" text={hhmm(v[v.length - 1])} armed={inView} /> : <span className="pp-seasons-giant pp-seasons-none">No boat</span>}
          <div className="pp-seasons-answer-side">
            <SeasonChips season={season} pick={pick} label="Season for this answer" tone="light" />
            <p>
              {v.length ? `On ${longDate(days[season].date)}, the last of ${v.length} departures from Vitznau.` : `On ${longDate(days[season].date)}, no boat leaves Vitznau.`}{' '}
              {vOther.length ? `In ${month(other)} it leaves at ${hhmm(vOther[vOther.length - 1])}.` : `In ${month(other)}, no boat leaves Vitznau.`}
            </p>
          </div>
        </div>

        <div className="pp-seasons-ticks" aria-hidden="true">
          {(['summer', 'winter'] as Season[]).map((x) => {
            const all = list(x, vitz.id);
            return (
              <div key={x} className={`pp-seasons-tick-layer ${season === x ? 'is-on' : ''}`}>
                {all.map((m, i) => (
                  <span key={`${m}-${i}`} className={`pp-seasons-tick ${i === all.length - 1 ? 'is-last' : ''}`} style={{ left: left(m), transitionDelay: `${i * 30}ms` }} />
                ))}
              </div>
            );
          })}
          <div className="pp-seasons-tick-base" />
        </div>
        <div className="pp-seasons-tick-axis" aria-hidden="true">
          {tickHours.map((h, i) => (
            <span key={h} className={i % 2 ? 'is-minor' : ''} style={axisStyle((h - frame.startH) / (frame.endH - frame.startH))}>
              {hhmm(h * 60)}
            </span>
          ))}
        </div>
        <p className="pp-seasons-small">Every departure from Vitznau that day; the tall mark is the last boat{v.length ? `, ${hhmm(v[v.length - 1])}` : ''}.</p>

        <div className="pp-seasons-qrow">
          {f && (
            <div className="pp-seasons-q pp-seasons-rise">
              <p className="pp-seasons-q-title">How early can you be on the water?</p>
              <Roll className="pp-seasons-big-num" text={hhmm(f.at)} armed={inView} />
              <p>
                {f.from} to {f.to}, arriving {hhmm(f.arr)}.{' '}
                {fo && fo.at === f.at && fo.fromId === f.fromId
                  ? `The same first boat in ${month('summer')} and in ${month('winter')}.`
                  : fo
                    ? `In ${month(other)}: ${hhmm(fo.at)} from ${fo.from}.`
                    : ''}
              </p>
            </div>
          )}
          {rutli && (r > 0 || ro > 0) && (
            <div className="pp-seasons-q pp-seasons-rise">
              <p className="pp-seasons-q-title">
                How often does a boat leave the{' '}
                <Link to={pierPagePath(rutli.id)} className="pp-seasons-inline">
                  Rütli
                </Link>
                ?
              </p>
              <span className="pp-seasons-big-num">
                <Roll text={String(r)} armed={inView} />×
              </span>
              <p>
                {r === 0 ? 'No departures' : r === 1 ? 'One departure' : 'Departures'} on {dayMonth(days[season].date)}; in {month(other)}, {ro === 0 ? 'none' : ro}. The meadow has no road: you arrive by boat, or on foot from Seelisberg.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

// ---- 3 · evenings on the water -------------------------------------------------------------------

const ROW1: [string, string][] = [
  ['home/theme-fondue.jpg', 'Fondue on board'],
  ['home/theme-moon.jpg', 'Full moon'],
  ['home/lake-lucerne-evening.jpg', 'Evening cruise, Lake Lucerne'],
  ['home/theme-dinner.jpg', 'Dinner'],
  ['home/theme-fireworks.jpg', 'Fireworks'],
];
const ROW2: [string, string][] = [
  ['home/theme-brunch.jpg', 'Brunch'],
  ['lakes/lake-geneva-dark.jpg', 'Lake Geneva at dusk'],
  ['lakes/lake-lucerne-dark.jpg', 'Lake Lucerne at blue hour'],
  ['lakes/lake-lugano-dark.jpg', 'Lake Lugano at night'],
];

function Evenings({ reduce }: { reduce: boolean }) {
  const [ref, inView] = useInView<HTMLElement>('0px');
  const visible = usePageVisible();
  const [paused, setPaused] = useState(false);
  const still = paused || !inView || !visible;
  const row = (items: [string, string][], rev: boolean, big: boolean) => (
    <div className={`pp-seasons-rib ${still ? 'is-paused' : ''} ${reduce ? 'is-still' : ''}`}>
      <div className={`pp-seasons-ribbon ${rev ? 'is-rev' : ''}`}>
        {(reduce ? items : [...items, ...items]).map(([src, label], i) => (
          <figure key={i} className={big ? 'is-big' : ''} aria-hidden={i >= items.length ? true : undefined}>
            <img src={`${BASE}${src}`} alt={i >= items.length ? '' : label} loading="lazy" />
            <figcaption>{label}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
  return (
    <section ref={ref} aria-labelledby="pp-seasons-eve" className="pp-seasons-eve">
      <div className="pp-seasons-wrap pp-seasons-eve-head">
        <div>
          <p className="pp-seasons-eyebrow">Evenings on the water</p>
          <h2 id="pp-seasons-eve" className="pp-seasons-big">
            Fondue. Full moon.
            <br />
            Fireworks.
          </h2>
          <p className="pp-seasons-lede">Operators run themed cruises on many lakes. Their dates, prices and sold-out flags are in the Lacus app, coming soon.</p>
        </div>
        {!reduce && (
          <button type="button" className="pp-seasons-ghost" onClick={() => setPaused(!paused)} aria-label={paused ? 'Play the moving photos' : 'Pause the moving photos'}>
            {paused ? 'Play photos' : 'Pause photos'}
          </button>
        )}
      </div>
      {row(ROW1, false, true)}
      {row(ROW2, true, false)}
      <div className="pp-seasons-eve-foot" />
    </section>
  );
}

// ---- 4 · twelve lakes ----------------------------------------------------------------------------

// Desktop mosaic placement (column, row) from the design, in the site's lake order.
const PLACE: [string, string, number][] = [
  ['1 / span 3', '1 / span 2', 44],
  ['4 / span 2', '1 / span 2', 38],
  ['6 / span 1', '1 / span 2', 28],
  ['1 / span 1', '3 / span 1', 24],
  ['2 / span 1', '3 / span 1', 24],
  ['3 / span 2', '3 / span 1', 30],
  ['5 / span 1', '3 / span 1', 24],
  ['6 / span 1', '3 / span 1', 24],
  ['1 / span 2', '4 / span 1', 30],
  ['3 / span 2', '4 / span 1', 30],
  ['5 / span 1', '4 / span 1', 24],
  ['6 / span 1', '4 / span 1', 24],
];

const PIER_NOTE: Record<string, string> = {
  'lake-neuchatel': ', one network with Murten',
  'lake-murten': ', one network with Neuchâtel',
  'lake-constance': ' in three countries',
};

function TileCount({ lakeId, season, near }: { lakeId: string; season: Season; near: boolean }) {
  const { index, status } = useIndex(lakeId, near);
  const days = useSeasonDays(index);
  if (status === 'none') return null;
  if (!days) return <span className="pp-seasons-tile-count is-loading">Counting trips</span>;
  // A package with no trip on either day doesn't hold that year's timetable yet: say nothing.
  if (days.summer.trips.length === 0 && days.winter.trips.length === 0) return null;
  const n = days[season].trips.length;
  return (
    <span className="pp-seasons-tile-count">
      {dayMonth(days[season].date)} {days[season].date.slice(0, 4)} · {n === 0 ? 'no boats' : `${n} ${n === 1 ? 'trip' : 'trips'}`}
    </span>
  );
}

function Lakes({ season, pick }: { season: Season; pick: (s: Season) => void }) {
  const [ref, inView] = useInView<HTMLElement>('0px 0px -10% 0px', true);
  const [nearRef, near] = useInView<HTMLDivElement>('600px 0px', true);
  const total = new Set(LAKE_LIST.flatMap((l) => getPiers(l.id).map((p) => p.id))).size;
  return (
    <section ref={ref} aria-labelledby="pp-seasons-lakes" className={`pp-seasons-lakes ${inView ? 'is-in' : ''}`}>
      <div className="pp-seasons-wrap pp-seasons-lakes-head">
        <p className="pp-seasons-eyebrow is-dark">Twelve lakes</p>
        <h2 id="pp-seasons-lakes" className="pp-seasons-big">
          {total} piers.
          <br />
          One search.
        </h2>
        <div className="pp-seasons-lakes-sub">
          <p>
            From Geneva’s paddle steamers to the Reichenau solar ferry. Pick a lake to read its guide, or compare the popular trips of every lake in the{' '}
            <Link to="/boat-trips-switzerland" className="pp-seasons-inline">
              trip planner
            </Link>
            .
          </p>
          <SeasonChips season={season} pick={pick} label="Season for the lake counts" tone="light" />
        </div>
      </div>
      <div ref={nearRef} className="pp-seasons-mosaic">
        {LAKE_LIST.map((lake, i) => {
          const [col, row, size] = PLACE[i] ?? ['auto', 'auto', 24];
          const n = getPiers(lake.id).length;
          return (
            <Link
              key={lake.id}
              to={guidePathIn(lake.id, 'en')}
              className="pp-seasons-tile"
              style={{ '--col': col, '--row': row, '--size': `${size}px`, transitionDelay: `${i * 50}ms` } as React.CSSProperties}
            >
              <img src={lakePhoto(lake.id)} alt="" loading="lazy" />
              <span className="pp-seasons-tile-shade" aria-hidden="true" />
              <span className="pp-seasons-tile-go" aria-hidden="true">
                Read the guide
              </span>
              <span className="pp-seasons-tile-text">
                <span className="pp-seasons-tile-name">{lake.name}</span>
                <span className="pp-seasons-tile-sub">
                  {lake.localName} · {n} piers{PIER_NOTE[lake.id] ?? ''}
                </span>
                <TileCount lakeId={lake.id} season={season} near={near} />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

// ---- 5 · apps ------------------------------------------------------------------------------------

function Apps() {
  return (
    <section aria-labelledby="pp-seasons-apps" className="pp-seasons-apps">
      <div className="pp-seasons-wrap pp-seasons-apps-grid">
        <div className="pp-seasons-rise">
          <p className="pp-seasons-eyebrow is-dark">Lacus for iPhone and Android</p>
          <h2 id="pp-seasons-apps" className="pp-seasons-apps-h">
            Tap a pier on the map.
            <br />
            The trip follows.
          </h2>
          <p className="pp-seasons-lede is-dark">The apps are free and need no account. Pick piers on the 3D map and browse the special cruises in the app. Coming soon.</p>
        </div>
        <StoreBadges tone="light" />
      </div>
    </section>
  );
}

// ---- the page ------------------------------------------------------------------------------------

export default function Proposal() {
  const reduce = useReducedMotion();
  const { index, status } = useIndex(LAKE);
  const days = useSeasonDays(index);
  const stats = useMemo(() => (days ? { summer: statsOf(days.summer), winter: statsOf(days.winter) } : null), [days]);
  const [season, setSeason] = useState<Season>('summer');
  const [playing, setPlaying] = useState(true);
  const [auto, setAuto] = useState(true);
  const visible = usePageVisible();
  const [rootRef, stageIn] = useInView<HTMLDivElement>('0px');

  const pick = useCallback((s: Season) => {
    setAuto(false);
    setSeason(s);
  }, []);

  // Until the visitor chooses, the season flips by itself every 11 s while the stage is on screen.
  useEffect(() => {
    if (!auto || !playing || reduce || !stageIn || !visible || !stats) return;
    const id = window.setInterval(() => setSeason((s) => (s === 'summer' ? 'winter' : 'summer')), 11000);
    return () => window.clearInterval(id);
  }, [auto, playing, reduce, stageIn, visible, stats]);

  const frame = useMemo(() => {
    if (!stats) return null;
    const both = [stats.summer, stats.winter];
    return {
      startH: Math.min(6, ...both.flatMap((x) => (x.first ? [Math.floor(x.first.at / 60)] : []))),
      endH: Math.min(30, Math.max(24, ...both.map((x) => Math.ceil(x.end / 60)))),
    };
  }, [stats]);

  return (
    <div className="pp-seasons">
      <div ref={rootRef}>
        <Stage season={season} pick={pick} days={days} stats={stats} status={status} reduce={reduce} playing={playing} setPlaying={setPlaying} auto={auto} />
      </div>
      {days && stats && frame && <Ask season={season} pick={pick} days={days} stats={stats} frame={frame} />}
      <Evenings reduce={reduce} />
      <Lakes season={season} pick={pick} />
      <Apps />
    </div>
  );
}
