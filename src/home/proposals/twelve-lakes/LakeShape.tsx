// A lake's true shape (OpenStreetMap water mask) with its piers and the boats on the water right now,
// from today's published timetable. Boats are placed on a straight line between two piers.
import { useEffect, useMemo, useState } from 'react';
import { getPiers } from '../../../piers';
import type { SearchIndex } from '../../../timetable/search';
import { zurichNow } from '../../../timetable/zurich';
import { dayOf, hhmm, pickDate, positionAt, project, todayInSwitzerland, type LakeShape } from '../kit';
import { cropTo, inCrop, waterStyle } from './crop';

export interface ShapeProps {
  lakeId: string;
  lakeName: string;
  index: SearchIndex | null;
  shape: LakeShape | null;
  failed: boolean;
  active: boolean; // on screen and the tab visible
  reduce: boolean;
  tone: 'light' | 'dark';
  maxHeight: number;
}

const nowMinute = () => zurichNow().secondsOfDay / 60;

export function LakeShapeNow({ lakeId, lakeName, index, shape, failed, active, reduce, tone, maxHeight }: ShapeProps) {
  const [minute, setMinute] = useState(nowMinute);
  useEffect(() => {
    if (!active) return;
    setMinute(nowMinute());
    const id = window.setInterval(() => setMinute(nowMinute()), reduce ? 60_000 : 2_000);
    return () => window.clearInterval(id);
  }, [active, reduce]);

  const lakePiers = useMemo(() => new Set(getPiers(lakeId).map((p) => p.id)), [lakeId]);

  const placed = useMemo(() => {
    if (!index || !shape) return null;
    const at = new Map<string, { x: number; y: number }>();
    for (const stop of index.pkg.stops) {
      if (!lakePiers.has(stop.id)) continue;
      const p = project(shape, stop.lat, stop.lon);
      if (p.x >= -0.01 && p.x <= 1.01 && p.y >= -0.01 && p.y <= 1.01) at.set(stop.id, p);
    }
    const date = pickDate(index, 'today');
    const day = date === todayInSwitzerland() ? dayOf(index, date) : null;
    const trips = day ? day.trips.filter((trip) => trip.calls.some((c) => lakePiers.has(c.stopId))) : [];
    const names = new Map(index.pkg.stops.map((s) => [s.id, s.shortName]));
    const crop = cropTo(shape, [...at.values()]);
    const local = new Map([...at].map(([id, p]) => [id, inCrop(shape, crop, p)]));
    return { at: local, trips, names, hasDay: Boolean(day), crop };
  }, [index, shape, lakePiers]);

  if (failed) return null;

  const boats: { key: string; x: number; y: number; ferry: boolean; docked: boolean }[] = [];
  let next: { at: number; pier: string } | null = null;
  if (placed) {
    for (const trip of placed.trips) {
      const pos = positionAt(trip, minute);
      if (pos) {
        const a = placed.at.get(pos.from);
        const b = placed.at.get(pos.to);
        if (a && b) boats.push({ key: trip.id, x: a.x + (b.x - a.x) * pos.t, y: a.y + (b.y - a.y) * pos.t, ferry: trip.category === 'FAE', docked: pos.from === pos.to });
      }
      for (let i = 0; i < trip.calls.length - 1; i++) {
        const call = trip.calls[i];
        if (call.dep > minute && lakePiers.has(call.stopId) && (!next || call.dep < next.at)) next = { at: call.dep, pier: placed.names.get(call.stopId) ?? '' };
      }
    }
  }
  const moving = boats.filter((b) => !b.docked).length;

  let caption = '';
  if (placed?.hasDay) {
    if (placed.trips.length === 0) caption = `No boats on ${lakeName} today.`;
    else if (boats.length > 0)
      caption = `${moving} ${moving === 1 ? 'boat' : 'boats'} on the water at ${hhmm(minute)}${boats.length > moving ? `, ${boats.length - moving} at a pier` : ''}.`;
    else if (next) caption = `No boat out at ${hhmm(minute)}. The next leaves ${next.pier} at ${hhmm(next.at)}.`;
    else caption = `No boat out at ${hhmm(minute)}. The day’s last boat has gone.`;
  }

  const crop = placed?.crop;
  const ratio = crop ? crop.w / crop.h : 4 / 3;
  return (
    <figure className={`tl-shape tl-shape--${tone}`}>
      <div
        className={`tl-shape-frame${crop ? '' : ' is-loading'}${reduce ? '' : ' is-moving'}`}
        style={{ aspectRatio: String(ratio), maxWidth: `calc(${maxHeight}px * ${ratio.toFixed(4)})` }}
        role="img"
        aria-label={`The shape of ${lakeName}, with its piers${boats.length ? ` and the ${boats.length} boats out now` : ''}`}
      >
        {shape && crop && <div className="tl-shape-water" style={waterStyle(shape, crop)} />}
        {placed &&
          [...placed.at.entries()].map(([id, p]) => <span key={id} className="tl-pier" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} />)}
        {boats.map((b) => (
          <span
            key={b.key}
            className={`tl-boat${b.ferry ? ' is-ferry' : ''}${b.docked ? ' is-docked' : ''}`}
            style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%` }}
          />
        ))}
      </div>
      <figcaption className="tl-shape-cap">
        {caption ? (
          <>
            <span className={`tl-live${boats.length && !reduce ? ' is-on' : ''}`} aria-hidden="true" />
            {caption}
          </>
        ) : (
          <span className="tl-skel tl-skel--line" aria-hidden="true" />
        )}
      </figcaption>
    </figure>
  );
}
