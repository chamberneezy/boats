// The drawn phone: the Lacus app's look (Deep Lake, Kanit times, status dots), one screen per phase.
// It shows only what the timetable package says for the chosen day; `p` (0..1) moves the phase's own
// clock: the countdown at the pier, the boat along the lake on board.
import { useMemo } from 'react';
import { Anchor, ArrowLeftRight, Car, Ship } from 'lucide-react';
import { hhmm, lakeMaskStyle, project, useLakeShape, type LakeShape } from '../kit';
import { dayMonth, LUCERNE, type PhaseModel, type TripStop } from './model';
import { PHASES, phaseState, type where } from './phases';

const minutes = (n: number) => (n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}` : `${n} min`);

export function CategoryGlyph({ category, size = 18 }: { category: string; size?: number }) {
  const Icon = category === 'BAV' ? Anchor : category === 'FAE' ? Car : Ship;
  const name = category === 'BAV' ? 'Paddle steamer' : category === 'FAE' ? 'Car ferry' : 'Motor vessel';
  return <Icon size={size} strokeWidth={1.8} aria-label={name} role="img" className="shrink-0 text-alpine-sky" />;
}

function StatusBar({ clock, dark }: { clock: number | undefined; dark: boolean }) {
  return (
    <div className={`pp-phone-status ${dark ? 'is-dark' : ''}`}>
      <span>{clock === undefined ? '' : hhmm(clock)}</span>
      <svg width="38" height="12" viewBox="0 0 38 12" aria-hidden="true">
        <rect x="0" y="7" width="3" height="5" rx="1" fill="currentColor" />
        <rect x="5" y="5" width="3" height="7" rx="1" fill="currentColor" />
        <rect x="10" y="2" width="3" height="10" rx="1" fill="currentColor" />
        <rect x="18" y="1" width="18" height="10" rx="3" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <rect x="20" y="3" width="11" height="6" rx="1.5" fill="currentColor" />
      </svg>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="pp-scr" aria-hidden="true">
      <div className="pp-skel" style={{ width: '45%', height: 12 }} />
      <div className="pp-skel" style={{ width: '75%', height: 24, marginTop: 8 }} />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="pp-skel" style={{ height: 52, marginTop: i ? 8 : 18, borderRadius: 12 }} />
      ))}
    </div>
  );
}

function BeforeYouGo({ m }: { m: PhaseModel }) {
  const from = m.stops[0];
  const to = m.stops[m.stops.length - 1];
  return (
    <div className="pp-scr pp-scr-in">
      <div className="pp-eyebrow">{dayMonth(m.date)}</div>
      <div className="pp-route">
        {from.name}
        <ArrowLeftRight size={18} strokeWidth={2} className="text-alpine-sky" aria-hidden="true" />
        {to.name}
      </div>
      <div className="pp-small">Departures from {hhmm(m.rows[0].dep)}</div>
      {m.rows.map((row) => (
        <div key={row.trip.id + row.dep} className={`pp-row ${row.trip.id === m.leg.trip.id ? 'is-chosen' : ''}`}>
          <span className="pp-dot pp-blink" />
          <div className="min-w-0 flex-1">
            <div className="pp-row-time">
              {hhmm(row.dep)} – {hhmm(row.arr)}
            </div>
            <div className="pp-row-meta">
              {minutes(row.arr - row.dep)} · {row.between ? `${row.between} stop${row.between === 1 ? '' : 's'} on the way` : 'no stops on the way'}
            </div>
          </div>
          <CategoryGlyph category={row.category} />
        </div>
      ))}
    </div>
  );
}

function AtThePier({ m, clock }: { m: PhaseModel; clock: number }) {
  const from = m.stops[0];
  const to = m.stops[m.stops.length - 1];
  return (
    <div className="pp-scr pp-scr-in">
      <div className="pp-small">
        {from.name} → {to.name}
      </div>
      <div className="pp-big-row">
        <span className="pp-big">{hhmm(from.dep)}</span>
        <span className="pp-dot pp-dot-lg pp-blink" />
      </div>
      <div className="pp-pier-row">
        {m.platform && <span className="pp-pier pp-ring">Pier {m.platform}</span>}
        <span className="pp-leaves">Leaves in {Math.max(1, Math.round(from.dep - clock))} min</span>
      </div>
      <div className="pp-card pp-stops">
        {m.stops.map((s, i) => (
          <div key={s.id + i} className="pp-stop">
            <span className="pp-stop-ring" />
            <span className="flex-1">{s.name}</span>
            <span className="pp-stop-time">{hhmm(i === m.stops.length - 1 ? s.arr : s.dep)}</span>
          </div>
        ))}
      </div>
      <div className="pp-note-small">Boat names appear where the operator publishes them.</div>
    </div>
  );
}

// The rider's stretch of lake, cut from the true OpenStreetMap shape and fitted around the route.
const VW = 600;
const VH = 330;
function useRouteView(shape: LakeShape | null, stops: TripStop[]) {
  return useMemo(() => {
    if (!shape) return null;
    const pts = stops.map((s) => {
      const q = project(shape, s.lat, s.lon);
      return { x: q.x * shape.W, y: q.y * shape.H };
    });
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    let x0 = Math.min(...xs);
    let x1 = Math.max(...xs);
    let y0 = Math.min(...ys);
    let y1 = Math.max(...ys);
    const padX = Math.max(40, (x1 - x0) * 0.14);
    const padY = Math.max(40, (y1 - y0) * 0.3);
    x0 -= padX;
    x1 += padX;
    y0 -= padY;
    y1 += padY;
    const s = Math.min(VW / (x1 - x0), VH / (y1 - y0));
    const ox = (x0 + x1) / 2 - VW / 2 / s;
    const oy = (y0 + y1) / 2 - VH / 2 / s;
    const to = (p: { x: number; y: number }) => ({ x: (p.x - ox) * s, y: (p.y - oy) * s });
    const frame = { left: `${(-ox * s * 100) / VW}%`, top: `${(-oy * s * 100) / VH}%`, width: `${(shape.W * s * 100) / VW}%`, height: `${(shape.H * s * 100) / VH}%` };
    const view = pts.map(to);
    const toLatLon = (lat: number, lon: number) => {
      const q = project(shape, lat, lon);
      return to({ x: q.x * shape.W, y: q.y * shape.H });
    };
    return { frame, view, toLatLon };
  }, [shape, stops]);
}

function OnBoard({ m, at, pos, next }: { m: PhaseModel; at: number; pos: ReturnType<typeof where>; next: TripStop }) {
  const shape = useLakeShape(LUCERNE);
  const view = useRouteView(shape, m.stops);
  const dep = m.stops[0].dep;
  const arr = m.stops[m.stops.length - 1].arr;
  const boat = view?.toLatLon(pos.lat, pos.lon);
  // Labels: skip a name that would sit on an earlier one; alternate above and below.
  const labels = useMemo(() => {
    if (!view) return [];
    const placed: { x: number; y: number }[] = [];
    return view.view.map((p, i) => {
      const last = i === view.view.length - 1;
      const clash = placed.some((q) => Math.abs(q.x - p.x) < 110 && Math.abs(q.y - p.y) < 34);
      if ((clash && !last) || (i > 0 && !last && placed.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 60))) return null;
      placed.push(p);
      const below = i % 2 === 1;
      const anchor: 'start' | 'end' | 'middle' = p.x < 90 ? 'start' : p.x > VW - 90 ? 'end' : 'middle';
      return { x: anchor === 'start' ? p.x - 8 : anchor === 'end' ? p.x + 8 : p.x, y: below ? p.y + 44 : p.y - 20, anchor };
    });
  }, [view]);
  return (
    <div className="pp-scr pp-scr-in pp-scr-tight">
      <div className="pp-card pp-map" style={{ aspectRatio: `${VW} / ${VH}` }}>
        {shape && view ? (
          <>
            <div className="pp-map-water" style={{ ...lakeMaskStyle(shape), ...view.frame, aspectRatio: undefined }} />
            <svg viewBox={`0 0 ${VW} ${VH}`} className="pp-map-svg" role="img" aria-label={`Map of Lake Lucerne from ${m.stops[0].name} to ${m.stops[m.stops.length - 1].name}, the boat ${pos.at ? `at ${pos.at}` : `between ${pos.between}`}`}>
              <polyline points={view.view.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#16384A" strokeWidth="4" strokeDasharray="2 9" strokeLinecap="round" />
              {view.view.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r="7" fill="#fff" stroke="#16384A" strokeWidth="3" />
              ))}
              {labels.map((l, i) =>
                l ? (
                  <text key={i} x={l.x} y={l.y} textAnchor={l.anchor} className="pp-map-label">
                    {m.stops[i].name}
                  </text>
                ) : null,
              )}
              {boat && (
                <g transform={`translate(${boat.x} ${boat.y})`}>
                  <circle className="pp-pulse" r="11" fill="#4A90A4" />
                  <circle r="11" fill="#16384A" stroke="#fff" strokeWidth="4" />
                </g>
              )}
            </svg>
          </>
        ) : (
          <div className="pp-skel absolute inset-0" style={{ borderRadius: 0 }} />
        )}
      </div>
      <div className="px-1.5 pt-3.5">
        <div className="pp-eyebrow">Next stop</div>
        <div className="pp-next">
          {next.name} · {hhmm(next.arr)}
        </div>
        <div className="pp-progress">
          <div style={{ width: `${Math.round(((at - dep) / Math.max(1, arr - dep)) * 100)}%` }} />
        </div>
        {m.stops.map((s, i) => (
          <div key={s.id + i} className="pp-onboard-stop" style={{ opacity: s.dep < at && s !== next ? 0.45 : 1 }}>
            <span>{s.name}</span>
            <span className="pp-stop-time">{hhmm(i === m.stops.length - 1 ? s.arr : s.dep)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AfterLastBoat({ m }: { m: PhaseModel }) {
  const pier = m.stops[m.stops.length - 1];
  const gone = m.vitznauDeps.slice(-3);
  return (
    <div className="pp-scr pp-scr-in">
      <div className="pp-route">{pier.name}</div>
      <div className="pp-small pp-on-dark">Departures · {dayMonth(m.date)}</div>
      {gone.map((g) => (
        <div key={g.at + g.to} className="pp-gone">
          <span className="pp-stop-time">{hhmm(g.at)}</span>
          <span>{g.to}</span>
        </div>
      ))}
      {m.taxis.length > 0 && (
        <div className="pp-taxi">
          <div className="pp-taxi-title">The last boat has left · Water taxi on request from {pier.name}</div>
          {m.taxis.slice(0, 3).map((x) => (
            <div key={x.id} className="pp-taxi-row">
              <div className="pp-taxi-name">{x.name}</div>
              <div className="pp-taxi-hours">{x.hours ?? x.area}</div>
            </div>
          ))}
        </div>
      )}
      {m.nextMorning !== null && (
        <div className="pp-tomorrow">
          Next boat to {m.stops[0].name}: <span className="pp-stop-time">{`${dayMonth(m.nextDate).split(' ')[0]} ${hhmm(m.nextMorning)}`}</span>
        </div>
      )}
    </div>
  );
}

/** The phone itself. `m` undefined = still loading (a calm skeleton in the same frame). */
export function Phone({ m, phase, p }: { m: PhaseModel | undefined; phase: number; p: number }) {
  const state = m ? phaseState(m, phase, p) : null;
  const dark = phase === 3 && Boolean(m);
  return (
    <div className="pp-phone" role="img" aria-label={m ? `The Lacus app, ${PHASES[phase].label.toLowerCase()}` : 'The Lacus app, loading'}>
      <div className={`pp-phone-screen ${dark ? 'is-dark' : ''}`}>
        <div className="pp-phone-notch" />
        <StatusBar clock={state?.clock} dark={dark} />
        {!m || !state ? (
          <Skeleton />
        ) : (
          <div key={phase}>
            {phase === 0 && <BeforeYouGo m={m} />}
            {phase === 1 && <AtThePier m={m} clock={state.clock} />}
            {phase === 2 && <OnBoard m={m} at={state.at} pos={state.pos} next={state.next} />}
            {phase === 3 && <AfterLastBoat m={m} />}
          </div>
        )}
      </div>
    </div>
  );
}
