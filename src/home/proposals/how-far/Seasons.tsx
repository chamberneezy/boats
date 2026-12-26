// 2 · Same pier, other season: the chosen pier on a summer and a winter day of the real timetable.
import { useMemo, useRef } from 'react';
import { hhmm, type LakeDay } from '../kit';
import { useCountTo, useInView } from './hooks';
import { directTrips, duration, longDate, monthOf, reachFrom, shortDate } from './reach';

interface Props {
  summer: LakeDay | null;
  winter: LakeDay | null;
  start: string;
}

function Big({ value, run }: { value: number; run: boolean }) {
  return <>{useCountTo(value, run)}</>;
}

const list = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

function computeData(summer: LakeDay | null, winter: LakeDay | null, start: string) {
    if (!summer || !winter) return null;
    const name = summer.stops.find((s) => s.id === start)?.name ?? winter.stops.find((s) => s.id === start)?.name ?? '';
    const sides = ([['summer', summer], ['winter', winter]] as const).map(([key, day]) => {
      const reach = reachFrom(day, start);
      return { key, day, reach, piers: reach.piers.length, trips: day.trips.length };
    });
    const allPiers = Math.max(1, summer.stops.length - 1, winter.stops.length - 1);
    // The furthest pier one boat reaches from here in summer, for the closing sentence.
    const far = sides[0].reach.piers[sides[0].reach.piers.length - 1];
    const farName = far ? summer.stops.find((s) => s.id === far.stopId)?.name : null;
    const trips = far ? sides.map((s) => directTrips(s.day, start, far.stopId)) : null;
    const deps = sides.map((s) => s.reach.departures);
    const lo = Math.min(6, ...deps.flat().map((m) => Math.floor(m / 60)));
    const hi = Math.max(24, ...deps.flat().map((m) => Math.ceil(m / 60)));
    return { name, sides, allPiers, far, farName, trips, deps, lo, hi };
}

export function Seasons({ summer, winter, start }: Props) {
  const data = useMemo(() => computeData(summer, winter, start), [summer, winter, start]);

  if (!data) {
    return (
      <section className="pp-how-far__two" aria-busy="true">
        <div className="pp-how-far__pad">
          <p className="pp-how-far__eyebrow is-dark">Same pier, other season</p>
          <div className="pp-how-far__skeleton" style={{ height: 420 }} />
        </div>
      </section>
    );
  }

  return <SeasonsBody data={data} />;
}

type Data = NonNullable<ReturnType<typeof computeData>>;

function SeasonsBody({ data }: { data: Data }) {
  const top = useRef<HTMLDivElement>(null);
  const bars = useRef<HTMLDivElement>(null);
  const topIn = useInView(top, { once: true, margin: '0px 0px -15% 0px' });
  const barsIn = useInView(bars, { once: true, margin: '0px 0px -15% 0px' });
  const { name, sides, allPiers, far, farName, trips, deps, lo, hi } = data;
  const [sm, wm] = [monthOf(sides[0].day.date), monthOf(sides[1].day.date)];
  const first = deps.map((d) => d[0]);
  const last = deps.map((d) => d[d.length - 1]);
  const span = (hi - lo) * 60;
  const axis = Array.from({ length: Math.floor((hi - lo) / 3) + 1 }, (_, i) => lo + i * 3);

  let firstLine = '';
  if (first[0] !== undefined && first[1] !== undefined) {
    firstLine =
      first[0] === first[1] ? `First boat ${hhmm(first[0])} on both days` : `First boat ${hhmm(first[0])} in ${sm}, ${hhmm(first[1])} in ${wm}`;
    firstLine += ` · last ${hhmm(last[0])} in ${sm}, ${hhmm(last[1])} in ${wm}`;
  }

  let closing = '';
  if (far && farName && trips && trips[0].fastest !== null) {
    const [s, w] = trips;
    closing = `The fastest boat from ${name} to ${farName} without a change takes ${duration(trips[0].fastest)}. On ${shortDate(sides[0].day.date)}, ${s.deps.length} ${s.deps.length === 1 ? 'boat makes' : 'boats make'} that trip. `;
    if (w.deps.length === 0) closing += `On ${shortDate(sides[1].day.date)}, none does. `;
    else if (w.deps.length <= 2)
      closing += `On ${shortDate(sides[1].day.date)}, ${w.deps.length === 1 ? 'one does' : 'two do'}, leaving at ${list(w.deps.map(hhmm))}. `;
    else closing += `On ${shortDate(sides[1].day.date)}, ${w.deps.length} do. `;
  }
  closing += 'Lacus shows the trips that run on the day you pick, nothing more.';

  return (
    <section className="pp-how-far__two" aria-labelledby="pp-how-far-seasons">
      <div className="pp-how-far__pad">
        <p className="pp-how-far__eyebrow is-dark">Same pier, other season</p>
        <h2 id="pp-how-far-seasons" className="pp-how-far__h2">
          The lake shrinks in winter. <span className="pp-how-far__soft">Not on the map, in the timetable.</span>
        </h2>
        <div ref={top} className={`pp-how-far__compare${topIn ? ' is-in' : ''}`}>
          {sides.map((side) => (
            <div key={side.key} className="pp-how-far__side">
              <div className="pp-how-far__huge tabular-nums">
                <Big value={side.piers} run={topIn} />
              </div>
              <div className="pp-how-far__side-what">
                {side.piers === 1 ? 'pier' : 'piers'} one boat from {name}
              </div>
              <div className="pp-how-far__side-day">
                {longDate(side.day.date)} · {side.trips} trips on the lake that day
              </div>
              <div className="pp-how-far__bar">
                <div style={{ width: `${Math.round((side.piers / allPiers) * 100)}%` }} className={side.key === 'winter' ? 'is-winter' : ''} />
              </div>
            </div>
          ))}
        </div>

        <div ref={bars} className={`pp-how-far__codes${barsIn ? ' is-in' : ''}`}>
          <div className="pp-how-far__codes-head">
            <h3>Every departure time from {name}, one line each</h3>
            {firstLine && <p className="tabular-nums">{firstLine}</p>}
          </div>
          {sides.map((side, i) => (
            <div key={side.key} className="pp-how-far__code">
              <div>
                <div className="pp-how-far__code-label">{monthOf(side.day.date)}</div>
                <div className="pp-how-far__code-count">
                  {deps[i].length} departure {deps[i].length === 1 ? 'time' : 'times'}
                </div>
              </div>
              <div className={`pp-how-far__code-lines${side.key === 'winter' ? ' is-winter' : ''}`} role="img" aria-label={`${deps[i].length} departures from ${name} on ${longDate(side.day.date)}${deps[i].length ? `, from ${hhmm(deps[i][0])} to ${hhmm(deps[i][deps[i].length - 1])}` : ''}`}>
                {deps[i].map((m) => (
                  <span key={m} style={{ left: `${((m - lo * 60) / span) * 100}%` }} title={hhmm(m)} />
                ))}
              </div>
            </div>
          ))}
          <div className="pp-how-far__code pp-how-far__code-axis" aria-hidden="true">
            <span />
            <div className="tabular-nums">
              {axis.map((h) => (
                <span key={h} style={{ left: `${((h - lo) / (hi - lo)) * 100}%` }}>
                  {h === 24 ? '24' : String(h % 24).padStart(2, '0')}:00
                </span>
              ))}
            </div>
          </div>
          <p className="pp-how-far__closing">{closing}</p>
        </div>
      </div>
    </section>
  );
}
