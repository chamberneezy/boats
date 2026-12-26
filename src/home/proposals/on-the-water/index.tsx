// Proposal A, "On the water now" (design canvas round 2, R01): every boat of a real day on Lake
// Lucerne moves on the lake's true shape. Today's boats from the current Swiss minute when today
// has boats; a summer and a winter Wednesday of the same published timetable one tap away. Drag
// the clock, change the speed, tap a boat to follow its trip. Then a sentence lit by scrolling,
// the eleven other lakes, and the apps (coming soon). Everything shown is read from the published
// timetable, the directory and the reviewed lake facts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { StoreBadges } from '../../../components/StoreBadges';
import { MapCredit } from '../../../components/MapCredit';
import lakeFacts from '../../../data/lakeFacts.json';
import { getDirectory } from '../../../directory';
import { guidePathIn } from '../../../i18n/i18n';
import { getHubPier, getPiers } from '../../../piers';
import { pierPagePath, routePagePath } from '../../../places';
import { tripPath } from '../../../routes';
import { zurichEpochSeconds, zurichNow } from '../../../timetable/zurich';
import { searchHref } from '../../data';
import { LAKE_LIST, dayOf, hhmm, lakePhoto, pickDate, todayInSwitzerland, useLakeIndex, type DayTrip } from '../kit';
import { Clock, useMinute, useOnScreen, useReducedMotion } from './clock';
import { LakeMap } from './LakeMap';
import { countAt, firstDep, lastArr, playDay, spanOf, useGeometry, type DayKey, type Played, type Span } from './model';
import { useWater } from './water';
import './style.css';

const LAKE = 'lake-lucerne';
const SPEEDS = [
  { label: 'Slow', perSecond: 2 },
  { label: 'Medium', perSecond: 6 },
  { label: 'Fast', perSecond: 20 },
];
const CATEGORY: Record<string, string> = { BAT: 'Motor vessel', BAV: 'Paddle steamer', FAE: 'Car ferry' };

const parseDate = (date: string) => new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)));
const longDate = (date: string) => parseDate(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const shortDate = (date: string) => parseDate(date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** Shorter, for the small phone picture: "12 min", "1 h 40". */
function inShort(at: number, t: number) {
  const n = Math.round(at - t);
  if (n <= 0) return 'now';
  if (n < 100) return `${n} min`;
  return `${Math.floor(n / 60)} h ${String(n % 60).padStart(2, '0')}`;
}

function inMinutes(at: number, t: number) {
  const n = Math.round(at - t);
  if (n <= 0) return 'now';
  if (n < 60) return `in ${n} min`;
  return `in ${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}`;
}

const DAY_LABEL: Record<DayKey, string> = { today: 'Today', summer: 'Summer day', winter: 'Winter day' };
const DAY_NOTE: Record<DayKey, string> = { today: 'today’s timetable', summer: 'summer timetable', winter: 'winter timetable' };

export default function Proposal() {
  const index = useLakeIndex(LAKE);
  const water = useWater(LAKE);
  const reduced = useReducedMotion();

  const days = useMemo(() => {
    if (!index) return null;
    const today = todayInSwitzerland();
    const todayDay = pickDate(index, 'today') === today ? dayOf(index, today) : null;
    return { today: todayDay, summer: dayOf(index, pickDate(index, 'summer')), winter: dayOf(index, pickDate(index, 'winter')) };
  }, [index]);
  const span = useMemo<Span>(() => spanOf(days ? [days.today, days.summer, days.winter] : []), [days]);
  const played = useMemo(() => {
    if (!days) return null;
    const out: Partial<Record<DayKey, Played>> = {};
    (['today', 'summer', 'winter'] as DayKey[]).forEach((key) => {
      const day = days[key];
      const p = day ? playDay(key, day, span) : null;
      if (p) out[key] = p;
    });
    return out;
  }, [days, span]);
  const geometry = useGeometry(water, days ? [days.today, days.summer, days.winter] : []);

  const [clock] = useState(() => new Clock());
  const [key, setKey] = useState<DayKey | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);

  // Start: today from the current Swiss minute when today has boats, else the summer day.
  useEffect(() => {
    if (!played || key) return;
    const start: DayKey = played.today ? 'today' : played.summer ? 'summer' : 'winter';
    const p = played[start];
    if (!p) return;
    const now = zurichNow().secondsOfDay / 60;
    const first = firstDep(p.first);
    const last = lastArr(p.lastArrival);
    let t = start === 'today' ? now : p.peak.t - 60;
    if (start === 'today' && (now > last || now < first - 90)) t = first - 5;
    clock.set(Math.max(span.start, Math.min(span.end, t)));
    setKey(start);
    setPlaying(!reduced);
  }, [played, key, clock, span, reduced]);

  const current = key && played ? (played[key] ?? null) : null;

  // Play: move the clock while the section is on screen and the tab is visible.
  const section = useRef<HTMLElement>(null);
  const onScreen = useOnScreen(section);
  useEffect(() => {
    if (!playing || !onScreen) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      let t = clock.t + dt * SPEEDS[speed].perSecond;
      if (t > span.end) t = span.start;
      clock.set(t);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, onScreen, speed, clock, span]);

  return (
    <div className="pp-on-the-water">
      <section ref={section} id="on-the-water" aria-labelledby="otw-h" className="otw-band">
        <div className="otw-wrap">
          <p className="otw-eyebrow">
            <span className="otw-dot otw-blink" aria-hidden="true" />
            On the water now
          </p>
          <h2 id="otw-h" className="otw-h-xl">
            Every boat on Lake Lucerne, <span className="otw-sky">minute by minute.</span>
          </h2>
          <p className="otw-lede">
            {played?.today
              ? 'Today’s boats from the official timetable, played back from the current minute. Let it run, drag the time, or switch to a summer Wednesday and watch the lake fill up.'
              : 'One real day from the official timetable, played back. Let it run, drag the time, or switch to a winter Wednesday and watch the lake empty out.'}
          </p>

          <Stage
            water={water}
            geometry={geometry}
            played={played}
            current={current}
            dayKey={key}
            setDayKey={(k) => {
              setKey(k);
              setSelected(null);
            }}
            span={span}
            clock={clock}
            playing={playing}
            setPlaying={setPlaying}
            speed={speed}
            setSpeed={setSpeed}
            selected={selected}
            setSelected={setSelected}
          />
        </div>
      </section>

      <LitSentence />
      <MoreLakes />
      <Apps water={water} geometry={geometry} current={current} clock={clock} />
    </div>
  );
}

// ───────────────────────────── the band: map, clock, timeline ─────────────────────────────

interface StageProps {
  water: ReturnType<typeof useWater>;
  geometry: ReturnType<typeof useGeometry>;
  played: Partial<Record<DayKey, Played>> | null;
  current: Played | null;
  dayKey: DayKey | null;
  setDayKey: (key: DayKey) => void;
  span: Span;
  clock: Clock;
  playing: boolean;
  setPlaying: (playing: boolean) => void;
  speed: number;
  setSpeed: (speed: number) => void;
  selected: string | null;
  setSelected: (id: string | null) => void;
}

function Stage(props: StageProps) {
  const { water, geometry, played, current, dayKey, setDayKey, span, clock, playing, setPlaying, speed, setSpeed, selected, setSelected } = props;
  const minute = useMinute(clock);
  const t = minute;
  const loading = !current;
  const onWater = current ? countAt(current, t) : 0;
  const clockText = hhmm(t);
  const keys = (['today', 'summer', 'winter'] as DayKey[]).filter((k) => played?.[k]);
  const chosen = selected && current ? current.trips.find((trip) => trip.id === selected) : undefined;

  return (
    <div className="otw-grid">
      {/* the lake */}
      <figure className="otw-figure" style={{ gridArea: 'map' }}>
        <div className="otw-mapbox">
          {water && geometry ? (
            <LakeMap
              water={water}
              geometry={geometry}
              played={current}
              clock={clock}
              labels
              selected={selected}
              onSelect={setSelected}
              label={current ? `Map of Lake Lucerne at ${clockText}: ${onWater} ${onWater === 1 ? 'boat' : 'boats'} on the water` : 'Map of Lake Lucerne'}
            />
          ) : (
            <div className="otw-map-skeleton" aria-hidden="true" />
          )}
          {water && geometry && (
            <MapCredit side="right">
              Lake outline © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors
            </MapCredit>
          )}
          {current && (
            <p className="otw-map-chip" aria-hidden="true">
              <span className="otw-num">{clockText}</span>
              <span className="otw-chip-sep" />
              <span className="otw-num">{onWater}</span> on the water
            </p>
          )}
        </div>
        <figcaption className="otw-caption-small">
          {current?.trips.some((trip) => trip.category === 'BAV') && (
            <span className="otw-legend">
              <span className="otw-legend-steamer" aria-hidden="true" /> Paddle steamer
            </span>
          )}
          <span>Boats move between piers along the water; where a boat is between two piers is worked out from the timetable’s times.</span>
        </figcaption>
      </figure>

      {/* transport + timeline */}
      <div className="otw-time" style={{ gridArea: 'time' }}>
        <div className="otw-ctrls">
          <button type="button" className="otw-icon" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause the day' : 'Play the day'} disabled={loading}>
            {playing ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><polygon points="7 4 20 12 7 20 7 4" /></svg>
            )}
          </button>
          <div role="group" aria-label="Playback speed" className="otw-seggroup">
            {SPEEDS.map((s, i) => (
              <button
                key={s.label}
                type="button"
                className="otw-seg"
                aria-pressed={speed === i}
                onClick={() => {
                  setSpeed(i);
                  setPlaying(true);
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
          {dayKey === 'today' && Math.abs(t - zurichNow().secondsOfDay / 60) > 1.5 && (
            <button type="button" className="otw-seg otw-now" onClick={() => clock.set(Math.max(span.start, Math.min(span.end, zurichNow().secondsOfDay / 60)))}>
              Now
            </button>
          )}
          <span className="otw-hint">Drag along the day to jump to any minute.</span>
        </div>
        <Timeline played={played} current={current} span={span} clock={clock} minute={t} setPlaying={setPlaying} showNow={dayKey === 'today'} />
      </div>

      {/* clock, count, departures */}
      <div className="otw-panel" style={{ gridArea: 'panel' }}>
        <p className="otw-date">{current ? `${longDate(current.day.date)} · ${DAY_NOTE[current.key]}` : ' '}</p>
        <div className="otw-clock" aria-live="off">{current ? clockText : '––:––'}</div>
        <p className="otw-swiss">Swiss time</p>

        <div role="group" aria-label="Which day" className="otw-days">
          {(keys.length ? keys : (['today', 'summer', 'winter'] as DayKey[])).map((k) => {
            const p = played?.[k];
            return (
              <button key={k} type="button" className="otw-seg otw-day" aria-pressed={dayKey === k} disabled={!p} onClick={() => setDayKey(k)}>
                <span className="otw-day-label">{DAY_LABEL[k]}</span>
                <span className="otw-day-sub">{p ? shortDate(p.day.date) : ' '}</span>
                <span className="otw-day-sub otw-num">{p ? `${p.trips.length} trips` : ' '}</span>
              </button>
            );
          })}
        </div>

        <div className="otw-count">
          <span className="otw-count-n">{current ? onWater : '–'}</span>
          <span className="otw-count-l">
            {onWater === 1 ? 'boat on' : 'boats on'}
            <br />
            the water
          </span>
        </div>
        {current ? <Progress current={current} t={t} /> : <p className="otw-progress">Loading the day’s timetable</p>}

        <SelectedTrip trip={chosen} current={current} t={t} onClose={() => setSelected(null)} />

        <h3 className="otw-h3">Next departures on the lake</h3>
        <NextDepartures current={current} t={t} showDots={dayKey === 'today'} />

        <a href={searchHref(LAKE)} className="otw-gold">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
          Search trips on Lake Lucerne
        </a>
      </div>
    </div>
  );
}

function Progress({ current, t }: { current: Played; t: number }) {
  const total = current.trips.length;
  const left = current.trips.filter((trip) => firstDep(trip) <= t).length;
  const done = current.trips.filter((trip) => lastArr(trip) < t).length;
  const stopName = (id: string) => current.stops.get(id)?.name ?? '';
  const first = current.first;
  const peak = current.peak;
  const lastDep = current.lastDep;
  let caption: string;
  if (t < firstDep(first)) caption = `Nothing moves yet. The first boat leaves ${stopName(first.calls[0].stopId)} at ${hhmm(firstDep(first))} for ${stopName(first.calls[first.calls.length - 1].stopId)}.`;
  else if (t < peak.t - 45) caption = `${left} of ${total} trips have left so far. The busiest moment comes at ${hhmm(peak.t)}, with ${peak.n} ${peak.n === 1 ? 'boat' : 'boats'} out at once.`;
  else if (t <= peak.t + 45) caption = `Around ${hhmm(peak.t)} the lake is at its busiest: ${peak.n} ${peak.n === 1 ? 'boat' : 'boats'} out at once.`;
  else if (t <= lastDep.t) caption = `${total - left} ${total - left === 1 ? 'trip' : 'trips'} still to leave. The last one leaves ${lastDep.from} at ${hhmm(lastDep.t)}.`;
  else if (t <= lastArr(current.lastArrival)) caption = `The last boat of the day is on its way to ${stopName(current.lastArrival.calls[current.lastArrival.calls.length - 1].stopId)}, arriving at ${hhmm(lastArr(current.lastArrival))}.`;
  else caption = `All ${total} trips are done. The lake is quiet until morning.`;
  return (
    <>
      <p className="otw-progress">
        {left} of {total} trips have left · {done} {done === 1 ? 'is' : 'are'} done
      </p>
      <p className="otw-story">{caption}</p>
    </>
  );
}

function tripLink(current: Played, trip: DayTrip) {
  const a = trip.calls[0].stopId;
  const b = trip.calls[trip.calls.length - 1].stopId;
  if (a === b) return pierPagePath(a);
  return tripPath(LAKE, { from: a, to: b, dep: zurichEpochSeconds(current.day.date, firstDep(trip) * 60) });
}

function SelectedTrip({ trip, current, t, onClose }: { trip: DayTrip | undefined; current: Played | null; t: number; onClose: () => void }) {
  if (!trip || !current) {
    return current ? <p className="otw-tap">Tap a boat on the map to follow its trip.</p> : null;
  }
  const name = (id: string) => current.stops.get(id)?.name ?? '';
  const a = trip.calls[0];
  const b = trip.calls[trip.calls.length - 1];
  const state = t < a.dep ? `Leaves ${inMinutes(a.dep, t)}` : t > b.arr ? `Arrived at ${hhmm(b.arr)}` : 'On the water';
  const piers = new Set(trip.calls.map((c) => c.stopId)).size;
  return (
    <div className="otw-trip" aria-live="polite">
      <div className="otw-trip-head">
        <p className="otw-trip-kicker">Following one trip</p>
        <button type="button" className="otw-trip-close" aria-label="Stop following this trip" onClick={onClose}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <p className="otw-trip-route">
        <span className="otw-num">{hhmm(a.dep)}</span> {name(a.stopId)} → <span className="otw-num">{hhmm(b.arr)}</span> {name(b.stopId)}
        {a.stopId === b.stopId ? ', round trip' : ''}
      </p>
      <p className="otw-trip-meta">
        {state} · {piers} piers · {CATEGORY[trip.category] ?? 'Boat'}
      </p>
      <Link to={tripLink(current, trip)} className="otw-trip-link">
        {a.stopId === b.stopId ? `Boats from ${name(a.stopId)}` : 'Open this trip'}
      </Link>
    </div>
  );
}

function NextDepartures({ current, t, showDots }: { current: Played | null; t: number; showDots: boolean }) {
  if (!current) {
    return (
      <ul className="otw-deps" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <li key={i} className="otw-dep otw-dep-skel">
            <span />
          </li>
        ))}
      </ul>
    );
  }
  const next = current.deps.filter((d) => d.t >= t).slice(0, 5);
  if (!next.length) return <p className="otw-nomore">The last trip of this day has left.</p>;
  return (
    <ul className="otw-deps">
      {next.map((d) => (
        <li key={`${d.tripId}-${d.stopId}-${d.t}`}>
          <Link to={d.roundTrip ? pierPagePath(d.stopId) : routePagePath(d.stopId, d.toId)} className="otw-dep">
            <span className="otw-dep-time otw-num">{hhmm(d.t)}</span>
            <span className="otw-dep-route">{d.roundTrip ? `${d.from}, round trip` : `${d.from} → ${d.to}`}</span>
            <span className="otw-dep-in otw-num">
              {inMinutes(d.t, t)}
              {showDots && <span className="otw-dot otw-blink" aria-hidden="true" />}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// The day as bars (boats out in each ten minutes), with a handle to drag to any minute.
function Timeline({ played, current, span, clock, minute, setPlaying, showNow }: { played: Partial<Record<DayKey, Played>> | null; current: Played | null; span: Span; clock: Clock; minute: number; setPlaying: (p: boolean) => void; showNow: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const width = span.end - span.start;
  const pct = (m: number) => ((Math.max(span.start, Math.min(span.end, m)) - span.start) / width) * 100;
  const scale = Math.max(1, ...Object.values(played ?? {}).map((p) => p!.peak.n));
  const buckets = useMemo(() => {
    if (!current) return [];
    const out: { m: number; n: number }[] = [];
    for (let m = span.start; m < span.end; m += 10) {
      let n = 0;
      for (let k = m; k < m + 10; k++) n = Math.max(n, countAt(current, k));
      out.push({ m, n });
    }
    return out;
  }, [current, span]);

  const setFrom = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    clock.set(Math.round(span.start + f * width));
  };
  const onKey = (event: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -30, PageUp: 30 }[event.key];
    let t = clock.t;
    if (step) t = Math.round(t) + step;
    else if (event.key === 'Home') t = span.start;
    else if (event.key === 'End') t = span.end;
    else return;
    event.preventDefault();
    setPlaying(false);
    clock.set(Math.max(span.start, Math.min(span.end, t)));
  };
  const ticks: number[] = [];
  for (let h = Math.ceil(span.start / 180) * 3; h * 60 <= span.end; h += 3) ticks.push(h * 60);
  const nowM = zurichNow().secondsOfDay / 60;
  const marks = current
    ? [
        { m: firstDep(current.first), label: `First boat ${hhmm(firstDep(current.first))}` },
        { m: current.peak.t, label: `Busiest ${hhmm(current.peak.t)} · ${current.peak.n} ${current.peak.n === 1 ? 'boat' : 'boats'}` },
        { m: lastArr(current.lastArrival), label: `Last arrival ${hhmm(lastArr(current.lastArrival))}` },
      ]
    : [];

  return (
    <div className="otw-timeline">
      <div
        ref={track}
        className="otw-track"
        role="slider"
        tabIndex={current ? 0 : -1}
        aria-label="Time of day"
        aria-valuemin={span.start}
        aria-valuemax={span.end}
        aria-valuenow={Math.round(minute)}
        aria-valuetext={`${hhmm(minute)} Swiss time`}
        onKeyDown={onKey}
        onPointerDown={(event) => {
          if (!current) return;
          dragging.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          setPlaying(false);
          setFrom(event.clientX);
        }}
        onPointerMove={(event) => dragging.current && setFrom(event.clientX)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
      >
        <div className="otw-bars" aria-hidden="true">
          {buckets.map((b) => {
            const h = Math.max(b.n ? 4 : 1.5, (b.n / scale) * 100);
            const state = b.m + 10 <= minute ? 'past' : b.m <= minute ? 'now' : 'future';
            return <span key={b.m} className={`otw-bar otw-bar-${state}`} style={{ left: `${pct(b.m)}%`, width: `${(10 / width) * 100}%`, height: `${h}%` }} />;
          })}
          {!current && <span className="otw-bars-skel" />}
          {marks.map((k) => (
            <span key={k.label} className="otw-mark" style={{ left: `${pct(k.m)}%` }} />
          ))}
          {showNow && current && nowM >= span.start && nowM <= span.end && <span className="otw-nowline" style={{ left: `${pct(nowM)}%` }} />}
        </div>
        {current && (
          <>
            <span className="otw-handle" style={{ left: `${pct(minute)}%` }} aria-hidden="true" />
            <span className="otw-bubble otw-num" style={{ left: `clamp(28px, ${pct(minute)}%, calc(100% - 28px))` }} aria-hidden="true">
              {hhmm(minute)}
            </span>
          </>
        )}
      </div>
      <div className="otw-ticks" aria-hidden="true">
        {ticks.map((m, i) => (
          <span key={m} className={`otw-tick otw-num ${i % 2 ? 'otw-tick-odd' : ''}`} style={{ left: `${pct(m)}%` }}>
            {hhmm(m)}
          </span>
        ))}
      </div>
      {current && (
        <ul className="otw-marks">
          {marks.map((k) => (
            <li key={k.label} className="otw-num">
              {k.label}
            </li>
          ))}
          {showNow && <li className="otw-marks-now">Now</li>}
        </ul>
      )}
      <p className="otw-note">
        Bars: boats out on the lake in each ten minutes of the day; today, summer and winter on the same scale. Every trip and time is from the official timetable Lacus publishes.
      </p>
    </div>
  );
}

// ───────────────────────────── a sentence lit by scrolling ─────────────────────────────

function LitSentence() {
  const piers = useMemo(() => new Set(Object.values(getDirectory().pierLists).flatMap((list) => list.map((p) => p.id))).size, []);
  const lakes = getDirectory().lakes.length;
  const words = `${lakes === 12 ? 'Twelve' : lakes} lakes and ${piers} piers, read from the official timetable three times a day, so the trips you see are the trips that run.`.split(' ');
  const box = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();
  const [lit, setLit] = useState(reduced ? words.length : 0);
  const near = useOnScreen(box, '200px');

  useEffect(() => {
    if (reduced) {
      setLit(words.length);
      return;
    }
    if (!near) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const el = box.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the sentence's top reaches 85% of the screen, 1 when its bottom reaches 45%.
      const from = vh * 0.85;
      const to = vh * 0.45;
      const f = (from - r.top) / (from - to + r.height);
      setLit(Math.round(Math.max(0, Math.min(1, f)) * words.length));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [near, reduced, words.length]);

  return (
    <section aria-label="What Lacus is" className="otw-lit">
      <div className="otw-wrap">
        <p ref={box} className="otw-lit-text">
          {words.map((word, i) => (
            <span key={i} className={`otw-word ${i < lit ? 'is-lit' : ''} ${/\d/.test(word) || /^(Twelve|run\.)$/.test(word) ? 'otw-word-sky' : ''}`}>
              {word}
            </span>
          ))}
        </p>
        <p className="otw-lit-sub">
          Timetables are refreshed at 06:00, 12:00 and 18:00 Swiss time, and official disruption messages are checked every hour through the day. The site reads in English, German, French, Italian, Arabic, Japanese, Chinese and Hindi.
        </p>
      </div>
    </section>
  );
}

// ───────────────────────────── the eleven other lakes ─────────────────────────────

interface LakeFact {
  maxDepthM: number;
  facts: { en: string }[];
}
const FACTS = (lakeFacts as unknown as { lakes: Record<string, LakeFact> }).lakes;

function MoreLakes() {
  const strip = useRef<HTMLDivElement>(null);
  const moving = useOnScreen(strip);
  const cards = LAKE_LIST.filter((lake) => lake.id !== LAKE).map((lake) => {
    const facts = FACTS[lake.id];
    const piers = getPiers(lake.id).length;
    const shared = lake.id === 'lake-neuchatel' ? ' with Murten' : lake.id === 'lake-murten' ? ' with Neuchâtel' : '';
    const stats = [piers ? `${piers} piers${shared}` : null, facts ? `${facts.maxDepthM} m deep` : null].filter(Boolean).join(' · ');
    const fact = facts?.facts.find((f) => !f.en.includes(`${facts.maxDepthM} m`))?.en ?? '';
    return { id: lake.id, name: lake.name, stats, fact, href: guidePathIn(lake.id, 'en') };
  });
  const card = (c: (typeof cards)[number], copy: boolean) => (
    <Link key={`${c.id}${copy ? '-copy' : ''}`} to={c.href} className={`otw-card ${copy ? 'otw-dup' : ''}`} tabIndex={copy ? -1 : undefined} aria-hidden={copy || undefined}>
      <img src={lakePhoto(c.id)} alt={copy ? '' : c.name} loading="lazy" decoding="async" />
      <span className="otw-card-text">
        <span className="otw-card-name">{c.name}</span>
        {c.stats && <span className="otw-card-stats otw-num">{c.stats}</span>}
        {c.fact && <span className="otw-card-fact">{c.fact}</span>}
      </span>
    </Link>
  );
  return (
    <section aria-labelledby="otw-more-h" className="otw-more">
      <div className="otw-wrap">
        <h2 id="otw-more-h" className="otw-h-more">
          Eleven more lakes.
          <br />
          <span className="otw-muted">One search.</span>
        </h2>
        <p className="otw-more-lede">
          From the Rhône at Geneva to the palms of Ticino. <span className="otw-hover-only">Hover to stop the strip, open a lake for its guide.</span>
          <span className="otw-touch-only">Swipe through, open a lake for its guide.</span>
        </p>
      </div>
      <div ref={strip} className={`otw-strip ${moving ? '' : 'is-still'}`}>
        <div className="otw-track-cards">
          {cards.map((c) => card(c, false))}
          {cards.map((c) => card(c, true))}
        </div>
      </div>
      <div className="otw-wrap">
        <p className="otw-more-note">
          Depths from each lake’s Wikipedia article; pier counts from the Lacus directory (Lake Neuchâtel and Lake Murten share one network). Every trip on all twelve lakes is in the{' '}
          <Link to="/boat-trips-switzerland" className="otw-inline-link">
            boat trip planner
          </Link>
          .
        </p>
      </div>
    </section>
  );
}

// ───────────────────────────── the apps ─────────────────────────────

function Apps({ water, geometry, current, clock }: { water: ReturnType<typeof useWater>; geometry: ReturnType<typeof useGeometry>; current: Played | null; clock: Clock }) {
  const minute = useMinute(clock);
  const hub = getHubPier(LAKE);
  const next = current && hub ? current.deps.filter((d) => d.stopId === hub.id && d.t >= minute).slice(0, 3) : [];
  const phone = useRef<HTMLDivElement>(null);
  const floating = useOnScreen(phone);
  return (
    <section aria-labelledby="otw-apps-h" className="otw-apps">
      <div className="otw-wrap otw-apps-grid">
        <div>
          <p className="otw-eyebrow otw-eyebrow-plain">The free Lacus app</p>
          <h2 id="otw-apps-h" className="otw-h-xl">
            The same lake, <span className="otw-sky">in your pocket.</span>
          </h2>
          <p className="otw-apps-lede">
            In the app you tap two piers on the map to get your trips, see every special cruise on the lake, and the next boats from the pier you are standing on. Free, with no account.
          </p>
          <div className="otw-apps-badges">
            <span className="otw-apps-soon">iOS and Android</span>
            <StoreBadges tone="dark" />
          </div>
        </div>

        <figure className="otw-phone-fig" aria-label="Example screen of the Lacus app">
          <div ref={phone} className={`otw-phone ${floating ? 'is-floating' : ''}`}>
            <div className="otw-phone-screen">
              <div className="otw-phone-status otw-num">
                <span>{current ? hhmm(minute) : ''}</span>
              </div>
              <div className="otw-phone-head">
                <p className="otw-phone-kicker">Maps</p>
                <p className="otw-phone-title">Lake Lucerne</p>
              </div>
              <div className="otw-phone-map">
                {water && geometry && <LakeMap water={water} geometry={geometry} played={current} clock={clock} theme="light" label="Lake Lucerne in the app, with the same boats as above" />}
              </div>
              <div className="otw-phone-card">
                <p className="otw-phone-card-h">Next from {hub?.name ?? 'Luzern'}</p>
                {next.length ? (
                  next.map((d) => (
                    <div key={`${d.tripId}-${d.t}`} className="otw-phone-row">
                      <span className="otw-dot" aria-hidden="true" />
                      <span className="otw-phone-time otw-num">{hhmm(d.t)}</span>
                      <span className="otw-phone-to">{d.roundTrip ? 'Round trip' : d.to}</span>
                      <span className="otw-phone-in otw-num">{inShort(d.t, minute)}</span>
                    </div>
                  ))
                ) : (
                  <p className="otw-phone-none">{current ? 'No more boats from here this day.' : ' '}</p>
                )}
              </div>
            </div>
          </div>
          <figcaption className="otw-phone-cap">Example screen. The boats and times on it are the same day as above.</figcaption>
        </figure>
      </div>
    </section>
  );
}
