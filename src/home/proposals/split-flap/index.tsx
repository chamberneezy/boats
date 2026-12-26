// Home proposal B, "Split-flap board" (design canvas round 2, R02): a station board whose flaps
// really turn, showing a Lake Lucerne pier's next real departures, then Every. Lake. Boat. and the
// apps. Every figure comes from the published timetable package, the directory, the reviewed lake
// facts and the boat catalog.
import { useMemo } from 'react';
import { pickDate } from '../kit';
import { cleanDay, useIndexState } from './board';
import { Board } from './Board';
import { Apps, Boats, Every, Lakes, type SeasonCount } from './Sections';
import './style.css';

export default function SplitFlapHome() {
  const state = useIndexState('lake-lucerne');
  const seasons = useMemo(() => {
    if (state.status !== 'ready') return { summer: null, winter: null };
    const count = (which: 'summer' | 'winter'): SeasonCount => {
      const date = pickDate(state.index, which);
      return { date, trips: cleanDay(state.index, date).trips.length };
    };
    return { summer: count('summer'), winter: count('winter') };
  }, [state]);

  return (
    <div className="pp-split-flap">
      <Board state={state} />
      <Every summer={seasons.summer} winter={seasons.winter} />
      <Lakes />
      <Boats />
      <Apps />
    </div>
  );
}
