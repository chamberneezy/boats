// Lake Lucerne, one real day: every trip of a summer or a winter Wednesday from the published
// timetable, played on the lake's true shape. A clock runs through the day; the slider takes over.
import { useEffect, useMemo, useState } from 'react';
import type { SearchIndex } from '../../../timetable/search';
import { dayOf, hhmm, pickDate, positionAt, project, type LakeShape } from '../kit';
import { cropTo, inCrop, waterStyle } from './crop';
import { useInView } from './hooks';
import { longDate, shortDate } from './lakes';

type Season = 'summer' | 'winter';

// A few names on the map, where they don't collide: side of the dot the label goes.
const LABELS: Record<string, 'start' | 'end' | 'above'> = {
  Luzern: 'above',
  Weggis: 'start',
  Vitznau: 'start',
  Beckenried: 'start',
  Brunnen: 'end',
  Flüelen: 'end',
  Alpnachstad: 'start',
  Küssnacht: 'start',
};

interface Props {
  index: SearchIndex | null;
  shape: LakeShape | null;
  failed: boolean;
  reduce: boolean;
  pageVisible: boolean;
}

export function LucerneDay({ index, shape, failed, reduce, pageVisible }: Props) {
  const [ref, inView] = useInView<HTMLDivElement>('0px');
  const [season, setSeason] = useState<Season>('summer');
  const [t, setT] = useState(13 * 60 + 10);
  const [playing, setPlaying] = useState(true);

  const dates = useMemo(() => (index ? { summer: pickDate(index, 'summer'), winter: pickDate(index, 'winter') } : null), [index]);
  const day = useMemo(() => (index && dates ? dayOf(index, dates[season]) : null), [index, dates, season]);

  const span = useMemo<[number, number]>(() => {
    if (!day || day.trips.length === 0) return [360, 1380];
    let lo = Infinity;
    let hi = 0;
    for (const trip of day.trips) {
      lo = Math.min(lo, trip.calls[0].dep);
      hi = Math.max(hi, trip.calls[trip.calls.length - 1].arr);
    }
    return [Math.max(0, Math.floor((lo - 20) / 10) * 10), Math.min(1439, hi + 10)];
  }, [day]);
  const firstDep = day && day.trips.length ? day.trips[0].calls[0].dep : null;

  const running = playing && inView && pageVisible && !reduce;
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setT((v) => (v + 1 > span[1] ? span[0] : v + 1)), 140);
    return () => window.clearInterval(id);
  }, [running, span]);

  const time = Math.max(span[0], Math.min(span[1], t));

  // The crop follows every pier in the package, so it stays put when the season changes.
  const crop = useMemo(() => (shape && index ? cropTo(shape, index.pkg.stops.map((s) => project(shape, s.lat, s.lon))) : null), [shape, index]);
  const pts = useMemo(() => {
    const at = new Map<string, { x: number; y: number; name: string }>();
    if (!shape || !day || !crop) return at;
    for (const stop of day.stops) {
      const p = inCrop(shape, crop, project(shape, stop.lat, stop.lon));
      at.set(stop.id, { ...p, name: stop.name });
    }
    return at;
  }, [shape, day, crop]);

  if (failed) return null;

  const boats: { key: string; x: number; y: number; kind: 'boat' | 'ferry' | 'steamer'; docked: boolean }[] = [];
  if (day) {
    for (const trip of day.trips) {
      const pos = positionAt(trip, time);
      if (!pos) continue;
      const a = pts.get(pos.from);
      const b = pts.get(pos.to);
      if (!a || !b) continue;
      const kind = trip.category === 'FAE' ? 'ferry' : trip.category === 'BAV' ? 'steamer' : 'boat';
      boats.push({ key: trip.id, x: a.x + (b.x - a.x) * pos.t, y: a.y + (b.y - a.y) * pos.t, kind, docked: pos.from === pos.to });
    }
  }
  const moving = boats.filter((b) => !b.docked).length;
  const docked = boats.length - moving;

  let outLine = '';
  if (day) {
    if (day.trips.length === 0) outLine = 'No trips on this day.';
    else if (boats.length === 0)
      outLine = firstDep !== null && time < firstDep ? `No boat out yet. The first leaves at ${hhmm(firstDep)}.` : 'No boat on the water at this minute.';
    else outLine = `${moving} ${moving === 1 ? 'boat' : 'boats'} on the water${docked ? `, ${docked} at a pier` : ''}.`;
  }

  const ratio = crop ? crop.w / crop.h : 1310 / 1127;
  const loading = !day || !shape || !crop;

  return (
    <div ref={ref} className="tl-day tl-rv" data-rv="">
      <div className="tl-day-map">
        <div
          className={`tl-day-frame${loading ? ' is-loading' : ''}${running ? ' is-moving' : ''}`}
          style={{ aspectRatio: String(ratio) }}
          role="img"
          aria-label={day ? `Lake Lucerne at ${hhmm(time)} on ${longDate(day.date)}: ${boats.length} boats shown` : 'Lake Lucerne, loading the timetable'}
        >
          {shape && crop && <div className="tl-shape-water" style={waterStyle(shape, crop)} />}
          {[...pts.entries()].map(([id, p]) => (
            <span key={id} className="tl-pier tl-pier--big" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} />
          ))}
          {[...pts.values()]
            .filter((p) => LABELS[p.name])
            .map((p) => (
              <span key={p.name} className={`tl-label tl-label--${LABELS[p.name]}`} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} aria-hidden="true">
                {p.name}
              </span>
            ))}
          {boats.map((b) => (
            <span key={b.key} className={`tl-boat tl-boat--big is-${b.kind}${b.docked ? ' is-docked' : ''}`} style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%` }} />
          ))}
        </div>
      </div>
      <div className="tl-day-side">
        <div className="tl-eb">
          <span className="tl-live is-on" aria-hidden="true" />
          The real timetable
        </div>
        <div>
          <div className="tl-day-title">{day ? longDate(day.date) : <span className="tl-skel tl-skel--title" />}</div>
          <div className="tl-day-sub">
            {day ? `${season === 'summer' ? 'Summer' : 'Winter'} timetable · ${day.trips.length} trips` : <span className="tl-skel tl-skel--line" />}
          </div>
        </div>
        <div className="tl-clock" aria-live="off">
          {hhmm(time)}
        </div>
        <p className="tl-day-out">{outLine || <span className="tl-skel tl-skel--line" />}</p>
        <div className="tl-seasons" role="group" aria-label="Timetable season">
          {(['summer', 'winter'] as Season[]).map((s) => (
            <button key={s} type="button" aria-pressed={season === s} className="tl-season" onClick={() => setSeason(s)} disabled={!dates}>
              {s === 'summer' ? 'Summer' : 'Winter'}
              {dates ? ` · ${shortDate(dates[s])}` : ''}
            </button>
          ))}
        </div>
        <label className="tl-range">
          <span>Time of day</span>
          <input
            type="range"
            min={span[0]}
            max={span[1]}
            step={1}
            value={time}
            aria-valuetext={hhmm(time)}
            onChange={(e) => {
              setT(Number(e.target.value));
              setPlaying(false);
            }}
          />
        </label>
        <div className="tl-day-row">
          {!reduce && (
            <button type="button" className="tl-ghost tl-ghost--sm" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause the clock' : 'Play the day on the map'}>
              {playing ? 'Pause' : 'Play the day'}
            </button>
          )}
          <span className="tl-legend">
            <span className="tl-key is-boat" /> boat
            <span className="tl-key is-steamer" /> paddle steamer
            <span className="tl-key is-ferry" /> car ferry
          </span>
        </div>
        <p className="tl-note">Boats are drawn on a straight line between piers. Times come from the published timetable.</p>
      </div>
    </div>
  );
}
