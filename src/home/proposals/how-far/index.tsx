// Proposal D · How far by boat (design canvas "Lacus Home directions", round 2, R04): pick a pier on
// the true shape of Lake Lucerne and slide the minutes; lines spread over the water to every pier
// one boat reaches. Then the same pier in summer and winter, the twelve lakes, the fleet and the apps.
// Every number comes from the published timetable (kit.ts) or the lake facts file.
import { useEffect, useMemo, useState } from 'react';
import { getTimetable } from '../../../timetable/client';
import type { SearchIndex } from '../../../timetable/search';
import { dayOf, pickDate, useLakeShape } from '../kit';
import { HowFar, LAKE, LUZERN, type Days, type Season } from './HowFar';
import { Apps, Fleet, TwelveLakes } from './More';
import { Seasons } from './Seasons';
import './style.css';

function useIndex(lakeId: string): { index: SearchIndex | null; failed: boolean } {
  const [state, setState] = useState<{ index: SearchIndex | null; failed: boolean }>({ index: null, failed: false });
  useEffect(() => {
    let live = true;
    getTimetable(lakeId)
      .then((loaded) => live && setState({ index: loaded?.index ?? null, failed: !loaded }))
      .catch(() => live && setState({ index: null, failed: true }));
    return () => {
      live = false;
    };
  }, [lakeId]);
  return state;
}

export default function Proposal() {
  const { index, failed } = useIndex(LAKE);
  const shape = useLakeShape(LAKE);
  const [season, setSeason] = useState<Season>('summer');
  const [start, setStart] = useState(LUZERN);

  const days = useMemo<Days | null>(
    () => (index ? { summer: dayOf(index, pickDate(index, 'summer')), winter: dayOf(index, pickDate(index, 'winter')), today: dayOf(index, pickDate(index, 'today')) } : null),
    [index],
  );
  // Every pier of the lake's package, so the map's frame stays put whichever day is shown.
  const allStops = useMemo(() => (index ? index.pkg.stops.map((s) => ({ id: s.id, lat: s.lat, lon: s.lon })) : []), [index]);

  // A pier with no boat on the chosen day falls back to Luzern.
  const day = days?.[season];
  const startServed = !day || day.stops.some((s) => s.id === start);
  useEffect(() => {
    if (!startServed) setStart(LUZERN);
  }, [startServed]);

  return (
    <div className="pp-how-far">
      <HowFar days={days} failed={failed} shape={shape} allStops={allStops} season={season} setSeason={setSeason} start={start} setStart={setStart} />
      {!failed && <Seasons summer={days?.summer ?? null} winter={days?.winter ?? null} start={start} />}
      <TwelveLakes />
      <Fleet />
      <Apps />
    </div>
  );
}
