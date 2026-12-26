// 1 · The split-flap board: a pier's next real departures on Lake Lucerne, from now (today's
// timetable; after the day's last boat, the next day's first boats with the day named). The piers
// take turns every seven seconds until one is tapped. Summer and winter replay a real Wednesday of
// the package at sixty times speed. The map beside it shows every boat on the lake at that minute.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { getPiers } from '../../../piers';
import { pierPagePath } from '../../../places';
import { searchFromPath } from '../../../routes';
import { zurichNow } from '../../../timetable/zurich';
import { departuresFrom, hhmm, lakeMaskStyle, pickDate, positionAt, project, todayInSwitzerland, useLakeShape, type LakeDay } from '../kit';
import { addDays, boardRows, cleanDay, longDate, nextDayRows, type BoardRow, type IndexState } from './board';
import { Flaps } from './Flap';
import { useActive, useReducedMotion } from './hooks';

const LAKE = 'lake-lucerne';
const PIER_NAMES = ['Luzern', 'Weggis', 'Vitznau', 'Brunnen', 'Flüelen', 'Beckenried', 'Bürgenstock', 'Rütli'];
const ROWS = 6;
const CYCLE_MS = 7000;
const T_MIN = 300; // 05:00
const T_MAX = 1439; // 23:59

type Mode = 'today' | 'summer' | 'winter';
type Run = 'live' | 'fast' | 'still';
const nowMinutes = () => zurichNow().secondsOfDay / 60;

export function Board({ state }: { state: IndexState }) {
  const ref = useRef<HTMLElement>(null);
  const active = useActive(ref);
  const reduced = useReducedMotion();
  const index = state.status === 'ready' ? state.index : null;

  const [mode, setMode] = useState<Mode>('today');
  const [run, setRun] = useState<Run>('live');
  const [t, setT] = useState(nowMinutes);
  const [pierId, setPierId] = useState<string | null>(null);
  const [auto, setAuto] = useState(true);
  const [cycleGen, setCycleGen] = useState(0);
  // The board flips in the first time it comes into view.
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (active && !revealed) setRevealed(true);
  }, [active, revealed]);

  const today = todayInSwitzerland();
  const date = index ? pickDate(index, mode) : null;
  const day = useMemo(() => (index && date ? cleanDay(index, date) : null), [index, date]);
  const piers = useMemo(() => {
    const all = getPiers(LAKE);
    return PIER_NAMES.flatMap((name) => all.find((p) => p.name === name) ?? []);
  }, []);
  const counts = useMemo(() => (day ? new Map(piers.map((p) => [p.id, departuresFrom(day, p.id, 0, 9999).length])) : null), [day, piers]);
  // A season replay offers only piers with boats that day; today offers all (the next day's boats show when today has none).
  const tabs = useMemo(() => (mode === 'today' || !counts ? piers : piers.filter((p) => (counts.get(p.id) ?? 0) > 0)), [mode, counts, piers]);
  const pier = tabs.find((p) => p.id === pierId) ?? tabs[0];

  // The clock: live Swiss time, a replay at sixty times speed, or still where the slider left it.
  useEffect(() => {
    if (!active || run === 'still') return;
    if (run === 'live') setT(nowMinutes());
    const id = window.setInterval(() => {
      if (run === 'live') setT(nowMinutes());
      else setT((x) => (Math.floor(x) + 1 > 1410 ? 330 : Math.floor(x) + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [active, run]);

  // The piers take turns until the visitor picks one.
  useEffect(() => {
    if (!active || !auto || reduced || tabs.length < 2 || !pier) return;
    const id = window.setTimeout(() => {
      const at = tabs.findIndex((p) => p.id === pier.id);
      setPierId(tabs[(at + 1) % tabs.length].id);
    }, CYCLE_MS);
    return () => window.clearTimeout(id);
  }, [active, auto, reduced, tabs, pier, cycleGen]);

  const minute = Math.floor(t);
  const rows = useMemo(() => (day && pier ? boardRows(day, pier.id, minute, ROWS) : []), [day, pier, minute]);
  const tomorrow = useMemo(
    () => (mode === 'today' && index && day && pier && rows.length < ROWS ? nextDayRows(index, day.date, pier.id, ROWS) : null),
    [mode, index, day, pier, rows.length],
  );
  const slots: BoardRow[] = [...rows, ...(tomorrow?.rows.slice(0, ROWS - rows.length) ?? [])];
  const dividerAt = tomorrow ? rows.length : -1;
  const destLength = useMemo(() => Math.max(14, ...(day?.stops.map((s) => [...s.name].length) ?? [0]), 'Round trip'.length), [day]);

  const onLake = day ? day.trips.filter((trip) => trip.calls[0].dep <= t && t < trip.calls[trip.calls.length - 1].arr).length : null;
  const allDay = pier && counts ? (counts.get(pier.id) ?? 0) : null;
  const pierName = pier?.name ?? '';
  const show = revealed && state.status === 'ready';

  const pickMode = (next: Mode) => {
    setMode(next);
    if (next === 'today') {
      setRun('live');
      setT(nowMinutes());
    } else {
      setRun(reduced ? 'still' : 'fast');
      setT(600);
    }
  };
  const pickPier = (id: string) => {
    setPierId(id);
    setAuto(false);
  };
  const dayName = (d: string) => (d === addDays(today, 1) ? `Tomorrow, ${longDate(d, false)}` : longDate(d, false));

  if (state.status === 'failed') return null;

  const dateLabel = date ? `${longDate(date)} · ${mode === 'today' ? (date === today ? 'today' : 'timetable') : `${mode} timetable`}` : '';
  const emptyText = !day ? '' : mode === 'today' ? 'No boats this week' : 'No more trips';

  return (
    <section ref={ref} className={`sf-board ${active ? '' : 'paused'}`} aria-labelledby="sf-board-h">
      <div className="sf-pad">
        <div className="sf-top">
          <p className="sf-eyebrow">
            Lake Lucerne{dateLabel && <span className="tn"> · {dateLabel}</span>}
          </p>
          <div role="group" aria-label="Which day" className="sf-segs">
            {(['today', 'summer', 'winter'] as Mode[]).map((m) => (
              <button key={m} type="button" className="seg" aria-pressed={mode === m} onClick={() => pickMode(m)}>
                {m === 'today' ? 'Today' : m === 'summer' ? 'Summer' : 'Winter'}
              </button>
            ))}
          </div>
        </div>

        <div className="sf-grid">
          <div className="sf-main">
            <h2 id="sf-board-h" className="sf-h">
              Next boats from<span className="sr-only"> {pierName}</span>
            </h2>
            <Flaps className="sf-pier" text={show ? pierName : ''} length={12} step={45} fit={{ max: 60, gap: 4 }} reduced={reduced} />
            <div role="group" aria-label="Pier" className="sf-tabs">
              {tabs.map((p) => {
                const on = p.id === pier?.id;
                return (
                  <button key={p.id} type="button" className="tab" aria-pressed={on} onClick={() => pickPier(p.id)}>
                    {p.name}
                    {on && auto && !reduced && <span key={`${p.id}-${cycleGen}-${active}`} className={`pg ${active ? '' : 'paused'}`} />}
                    {on && !(auto && !reduced) && <span className="pg still" />}
                  </button>
                );
              })}
            </div>
            <div className="sf-stats">
              <div>
                <p className="sf-label">Clock</p>
                <Flaps className="sf-clock" text={show ? hhmm(minute) : ''} length={5} step={25} reduced={reduced} />
                <span className="sr-only">{hhmm(minute)}</span>
              </div>
              <div>
                <p className="sf-label">Boats on the lake</p>
                <Flaps className="sf-num" text={show && onLake !== null ? String(onLake).padStart(2, ' ') : ''} length={2} step={40} reduced={reduced} />
                <span className="sr-only">{onLake ?? ''} boats on the lake</span>
              </div>
              <div>
                <p className="sf-label">Departures all day</p>
                <Flaps className="sf-num" text={show && allDay !== null ? String(allDay).padStart(2, ' ') : ''} length={2} base={80} step={40} reduced={reduced} />
                <span className="sr-only">
                  {allDay ?? ''} departures from {pierName} that day
                </span>
              </div>
            </div>
          </div>
          <BoardMap day={day} t={t} pierId={pier?.id ?? null} pierName={pierName} />
        </div>

        <div className="sf-rows">
          <div aria-hidden="true" className="sf-rowhead">
            <span className="c-time">Departs</span>
            <span className="c-dest">To</span>
            <span className="c-arr">Arrives</span>
            <span className="c-dot" />
          </div>
          <ol>
            {Array.from({ length: ROWS }, (_, r) => {
              const row = show ? slots[r] : undefined;
              const dest = row ? row.to : r === 0 && show ? emptyText : '';
              const sr = row
                ? row.to === 'Round trip'
                  ? `${hhmm(row.dep)}, round trip, back at ${hhmm(row.arr)}`
                  : `${hhmm(row.dep)} to ${row.to}, arrives ${hhmm(row.arr)}`
                : dest;
              return (
                <Fragment key={r}>
                  {dividerAt === r && tomorrow && (
                    <li className="sf-divider">
                      {rows.length === 0 ? `No more boats today from ${pierName}. ` : ''}
                      <span className="tn">{dayName(tomorrow.date)}</span>
                    </li>
                  )}
                  <li className="sf-row">
                    {sr && <span className="sr-only">{sr}</span>}
                    <Flaps className="c-time" text={row ? hhmm(row.dep) : ''} length={5} base={r * 70} step={30} reduced={reduced} />
                    <Flaps className="c-dest" text={dest} length={destLength} base={r * 70 + 150} step={26} fit={{ max: 34, gap: 3 }} reduced={reduced} />
                    <span className="c-arr">
                      <span className="sf-arrlabel" aria-hidden="true">
                        Arrives
                      </span>
                      <Flaps text={row ? hhmm(row.arr) : ''} length={5} base={r * 70 + 560} step={30} reduced={reduced} />
                    </span>
                    <span aria-hidden="true" className={`dot ${row ? '' : 'off'}`} style={{ animationDelay: `-${(r * 0.4).toFixed(1)}s` }} />
                  </li>
                </Fragment>
              );
            })}
          </ol>
        </div>

        <div className="sf-controls">
          <div className="sf-play">
            <button
              type="button"
              className="ctl"
              onClick={() => setRun(run === 'fast' ? 'still' : 'fast')}
              aria-label={run === 'fast' ? 'Pause the replay' : 'Replay the day at sixty times speed'}
            >
              {run === 'fast' ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M8 5v14M16 5v14" />
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
                  <path d="M7 4.5v15l12-7.5z" />
                </svg>
              )}
            </button>
            <label htmlFor="sf-tod" className="sf-todlabel">
              Time of day
            </label>
            <input
              id="sf-tod"
              type="range"
              min={T_MIN}
              max={T_MAX}
              step={1}
              value={Math.min(T_MAX, Math.max(T_MIN, minute))}
              aria-valuetext={hhmm(minute)}
              onChange={(e) => {
                setT(+e.target.value);
                setRun('still');
              }}
            />
            {mode === 'today' && run !== 'live' && (
              <button type="button" className="seg" onClick={() => pickMode('today')}>
                Back to now
              </button>
            )}
            {!auto && !reduced && (
              <button
                type="button"
                className="seg"
                onClick={() => {
                  setAuto(true);
                  setCycleGen((g) => g + 1);
                }}
              >
                Take turns again
              </button>
            )}
          </div>
          {pier && (
            <Link className="cta" to={searchFromPath(LAKE, pier.id)}>
              Search trips from {pierName}
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
          )}
        </div>
        <p className="sf-note">
          Real departures from the official timetable for {date ? <span className="tn">{longDate(date)}</span> : 'the day'}
          {mode === 'today' ? '' : `, a Wednesday of the ${mode} timetable`}
          {run === 'live' ? ', by the clock in Switzerland' : run === 'fast' ? ', replayed at sixty times speed' : ''}. Tap a pier, or drag the time. A green dot means no delay has been reported.
          {pier && (
            <>
              {' '}
              <Link to={pierPagePath(pier.id)} className="sf-link">
                {pierName}’s pier page: every boat today
              </Link>
            </>
          )}
        </p>
      </div>
    </section>
  );
}

function BoardMap({ day, t, pierId, pierName }: { day: LakeDay | null; t: number; pierId: string | null; pierName: string }) {
  const shape = useLakeShape(LAKE);
  const VW = 1000;
  const VH = shape ? (1000 * shape.H) / shape.W : 860;
  const points = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    if (!shape || !day) return map;
    for (const stop of day.stops) {
      const p = project(shape, stop.lat, stop.lon);
      if (p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1) map.set(stop.id, { x: p.x * VW, y: p.y * VH });
    }
    return map;
  }, [shape, day, VH]);
  const boats = useMemo(() => {
    if (!day) return [];
    return day.trips.flatMap((trip) => {
      const at = positionAt(trip, t);
      if (!at) return [];
      const a = points.get(at.from);
      const b = points.get(at.to);
      if (!a || !b) return [];
      return [{ id: trip.id, x: a.x + (b.x - a.x) * at.t, y: a.y + (b.y - a.y) * at.t }];
    });
  }, [day, t, points]);
  const ring = pierId ? points.get(pierId) : undefined;
  const labelRight = ring ? ring.x > VW * 0.62 : false;
  const labelBelow = ring ? ring.y < 70 : false;

  return (
    <figure className="sf-map">
      <div className="sf-mapbox" style={{ aspectRatio: shape ? `${shape.W} / ${shape.H}` : '1310 / 1127' }}>
        {shape && <div className="sf-water" style={lakeMaskStyle(shape)} />}
        <svg viewBox={`0 0 ${VW} ${VH}`} aria-hidden="true">
          {[...points.values()].map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r="6" fill="rgba(242,240,233,.42)" />
          ))}
          {ring && (
            <>
              <circle className="ring" cx={ring.x} cy={ring.y} r="16" fill="none" stroke="#7FB6C6" strokeWidth="4" />
              <circle cx={ring.x} cy={ring.y} r="11" fill="#7FB6C6" />
              <text
                x={labelRight ? ring.x - 26 : ring.x + 26}
                y={labelBelow ? ring.y + 52 : ring.y - 22}
                textAnchor={labelRight ? 'end' : 'start'}
                fill="#F2F0E9"
                fontFamily="Kanit, sans-serif"
                fontWeight="500"
                fontSize="40"
              >
                {pierName}
              </text>
            </>
          )}
          {boats.map((b) => (
            <circle key={b.id} className="boat" r="12" fill="#F2F0E9" style={{ transform: `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px)` }} />
          ))}
        </svg>
      </div>
      <figcaption>
        <span className="sf-key" aria-hidden="true" />A boat between two piers, drawn on a straight line. Lake outline from OpenStreetMap.
      </figcaption>
    </figure>
  );
}
