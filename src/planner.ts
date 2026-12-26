// The planner page (/boat-trips-switzerland, owner 2026-12-26): every popular trip of the twelve
// English lake guides side by side, to be filtered by season and time on the water. Its figures are
// the guides' own "Popular trips" tables (counted on two ordinary weekdays, reviewed with the
// guides), never new ones. Pure and Node-importable, so pipeline/tests/planner.test.ts checks that
// every row of every table reads.

import { pierNamed, popularTripNames } from './places.ts';

export interface PlannerTrip {
  lakeId: string;
  fromId: string;
  toId: string;
  /** Pier names as riders see them (always Latin letters, as the timetable shows them). */
  fromName: string;
  toName: string;
  /** Minutes: the fastest direct boat, and what most boats take. */
  fastest: number;
  usual: number;
  /** Boats per day in one direction on the guide's summer and winter weekday; 0 = none. */
  summer: number;
  winter: number;
  /** The winter count is for Sundays only (Lake Biel's winter boats). */
  winterSundaysOnly: boolean;
}

/** "about 2 h 10 min", "about 45 min", "about 1 h" -> minutes; null if it doesn't read. */
export function readMinutes(cell: string): number | null {
  const match = /^(?:about\s+)?(?:(\d+)\s*h)?\s*(?:(\d+)\s*min)?$/.exec(cell.trim());
  if (!match || (!match[1] && !match[2])) return null;
  return Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0);
}

/** "13", "none", "2 (Sundays)" -> the count and whether it is for Sundays only; null if it doesn't read. */
export function readCount(cell: string): { count: number; sundays: boolean } | null {
  const text = cell.trim();
  if (text === 'none') return { count: 0, sundays: false };
  const match = /^(\d+)(\s*\(Sundays\))?$/.exec(text);
  return match ? { count: Number(match[1]), sundays: Boolean(match[2]) } : null;
}

/** The cells of the "Popular trips" table's rows (From, To, fastest, most, summer, winter). */
function tableRows(markdown: string): string[][] {
  const section = markdown.split(/^## Popular trips\s*$/m)[1]?.split(/^## /m)[0] ?? '';
  return section
    .split('\n')
    .filter((line) => line.startsWith('|') && !/^\|\s*From\s*\|/.test(line) && !/^\|\s*-/.test(line))
    .map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
}

/**
 * Every popular trip of the English guides, in the guides' order, once: Lake Neuchâtel's and Lake
 * Murten's guides share the Murten-Neuchâtel trips (one network), so a pair already listed is skipped.
 * A row that doesn't read is left out (and fails the test).
 */
export function plannerTrips(guides: { lakeId: string; markdown: string }[]): PlannerTrip[] {
  const seen = new Set<string>();
  const trips: PlannerTrip[] = [];
  for (const { lakeId, markdown } of guides) {
    const names = popularTripNames(markdown);
    tableRows(markdown).forEach((cells, i) => {
      const [fromName, toName] = names[i] ?? [];
      const from = fromName ? pierNamed(lakeId, fromName) : undefined;
      const to = toName ? pierNamed(lakeId, toName) : undefined;
      const fastest = readMinutes(cells[2] ?? '');
      const usual = readMinutes(cells[3] ?? '');
      const summer = readCount(cells[4] ?? '');
      const winter = readCount(cells[5] ?? '');
      if (!from || !to || fastest === null || usual === null || !summer || !winter) return;
      const key = `${from.id}>${to.id}`;
      if (seen.has(key)) return;
      seen.add(key);
      trips.push({
        lakeId,
        fromId: from.id,
        toId: to.id,
        fromName: from.name,
        toName: to.name,
        fastest,
        usual,
        summer: summer.count,
        winter: winter.count,
        winterSundaysOnly: winter.sundays,
      });
    });
  }
  return trips;
}

export type Season = 'summer' | 'winter';
export type TripLength = 'any' | 'short' | 'medium' | 'long';

/** Up to 30 minutes, 30 minutes to an hour, over an hour: by the fastest direct boat. */
export const fitsLength = (minutes: number, length: TripLength) =>
  length === 'any' || (length === 'short' ? minutes <= 30 : length === 'medium' ? minutes > 30 && minutes <= 60 : minutes > 60);

/** The trips with boats in the season and of the length asked for. */
export const plannerMatches = (trips: PlannerTrip[], season: Season, length: TripLength) =>
  trips.filter((trip) => (season === 'summer' ? trip.summer : trip.winter) > 0 && fitsLength(trip.fastest, length));

/** The season a visitor most likely plans for: the guides' summer timetable from April to October. */
export const seasonOf = (month: number): Season => (month >= 4 && month <= 10 ? 'summer' : 'winter');
