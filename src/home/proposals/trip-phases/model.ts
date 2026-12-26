// The real numbers behind "Your trip, phase by phase": one Lake Lucerne trip of a published summer
// day, followed from the search to the last boat, and three example days on three lakes. Everything
// is read from the lakes' timetable packages through the proposals' kit; nothing is typed in by hand.
import { useMemo } from 'react';
import { dayOf, pickDate, useLakeIndex, type DayTrip, type LakeDay } from '../kit';
import type { SearchIndex } from '../../../timetable/search';
import { hasMultiplePiers } from '../../../piers';
import { getWaterTaxis, waterTaxisFrom } from '../../../waterTaxis';
import type { WaterTaxi } from '../../../timetable/types';

export const LUCERNE = 'lake-lucerne';
export const LUZERN = '8508492';
export const VITZNAU = '8508464';
const BRUNNEN = '8508470';
const OUCHY = '8501075';
const EVIAN = '1401730';
const ROMANSHORN_FERRY = '8506346';
const FRIEDRICHSHAFEN_FERRY = '8011121';
const ROMANSHORN = '8506112';
const FRIEDRICHSHAFEN = '8014649';

const DAY_MS = 86_400_000;
const msOf = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
export const addDays = (iso: string, days: number) => new Date(msOf(iso) + days * DAY_MS).toISOString().slice(0, 10);
const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options });
/** "Wednesday 14 July 2027" */
export const longDate = (iso: string) => `${weekdayOf(iso)} ${fmt({ day: 'numeric', month: 'long', year: 'numeric' }).format(msOf(iso))}`;
/** "Wednesday 14 July" */
export const dayMonth = (iso: string) => `${weekdayOf(iso)} ${fmt({ day: 'numeric', month: 'long' }).format(msOf(iso))}`;
/** "Wednesday" */
export const weekdayOf = (iso: string) => fmt({ weekday: 'long' }).format(msOf(iso));

/** One trip between two piers of a day: the part of a boat's run a rider is on. */
export interface Leg {
  trip: DayTrip;
  a: number; // index of the boarding call
  b: number; // index of the leaving call
  dep: number;
  arr: number;
  between: number; // stops on the way
  category: string;
}

export function legsBetween(day: LakeDay, fromId: string, toId: string): Leg[] {
  const out: Leg[] = [];
  for (const trip of day.trips) {
    const a = trip.calls.findIndex((call, i) => call.stopId === fromId && i < trip.calls.length - 1);
    if (a < 0) continue;
    const b = trip.calls.findIndex((call, i) => i > a && call.stopId === toId);
    if (b < 0) continue;
    out.push({ trip, a, b, dep: trip.calls[a].dep, arr: trip.calls[b].arr, between: b - a - 1, category: trip.category });
  }
  return out.sort((x, y) => x.dep - y.dep);
}

const namesOf = (index: SearchIndex) => new Map(index.pkg.stops.map((stop) => [stop.id, stop.shortName]));
const inPackage = (index: SearchIndex, iso: string) => iso >= index.pkg.validFrom && iso <= index.pkg.validUntil;

// ---- The one trip, phase by phase ----------------------------------------------------------------

export interface TripStop {
  id: string;
  name: string;
  lat: number;
  lon: number;
  arr: number;
  dep: number;
}

export interface PhaseModel {
  date: string;
  nextDate: string;
  leg: Leg;
  stops: TripStop[]; // the rider's calls, Luzern to Vitznau
  platform: string | null; // the pier number at Luzern, where the stop has several
  rows: Leg[]; // the search's list around the chosen trip
  beforeNoon: Leg[];
  vitznauDeps: { at: number; to: string }[];
  lastToLuzern: number | null;
  nextMorning: number | null; // first boat Vitznau -> Luzern the next day
  taxis: WaterTaxi[];
}

function phaseModel(index: SearchIndex): PhaseModel | null {
  const date = pickDate(index, 'summer');
  const day = dayOf(index, date);
  const names = namesOf(index);
  const legs = legsBetween(day, LUZERN, VITZNAU);
  if (!legs.length) return null;
  const leg = legs.find((l) => l.dep >= 600) ?? legs[0];
  const at = legs.indexOf(leg);
  const start = Math.max(0, Math.min(at - 2, legs.length - 5));
  const stopById = new Map(day.stops.map((stop) => [stop.id, stop]));
  const stops: TripStop[] = leg.trip.calls.slice(leg.a, leg.b + 1).map((call) => {
    const stop = stopById.get(call.stopId);
    return { id: call.stopId, name: stop?.name ?? names.get(call.stopId) ?? '', lat: stop?.lat ?? 0, lon: stop?.lon ?? 0, arr: call.arr, dep: call.dep };
  });
  const pkgTrip = index.pkg.trips.find((trip) => trip.id === leg.trip.id);
  const platform = hasMultiplePiers({ id: LUZERN }) ? (pkgTrip?.stops[leg.a]?.[3] ?? null) : null;

  const vitznauDeps: { at: number; to: string }[] = [];
  for (const trip of day.trips) {
    trip.calls.forEach((call, i) => {
      if (call.stopId === VITZNAU && i < trip.calls.length - 1) vitznauDeps.push({ at: call.dep, to: names.get(trip.calls[trip.calls.length - 1].stopId) ?? trip.headsign });
    });
  }
  vitznauDeps.sort((x, y) => x.at - y.at);
  const back = legsBetween(day, VITZNAU, LUZERN);
  const nextDate = addDays(date, 1);
  const nextBack = inPackage(index, nextDate) ? legsBetween(dayOf(index, nextDate), VITZNAU, LUZERN) : [];

  return {
    date,
    nextDate,
    leg,
    stops,
    platform,
    rows: legs.slice(start, start + 5),
    beforeNoon: legs.filter((l) => l.dep < 720),
    vitznauDeps,
    lastToLuzern: back.length ? back[back.length - 1].dep : null,
    nextMorning: nextBack.length ? nextBack[0].dep : null,
    taxis: waterTaxisFrom(getWaterTaxis(), LUCERNE, VITZNAU, date),
  };
}

/** undefined while loading, null when the day has no such trip (the band is then left out). */
export function usePhaseModel(): PhaseModel | null | undefined {
  const index = useLakeIndex(LUCERNE);
  return useMemo(() => (index ? phaseModel(index) : undefined), [index]);
}

// ---- Three example days -------------------------------------------------------------------------

export interface ScenarioLeg {
  dep: number;
  arr: number;
  from: string;
  to: string;
  between: number;
  category: string;
}

export interface Scenario {
  id: string;
  lakeId: string;
  lake: string;
  tab: string;
  place: string;
  title: string;
  date: string;
  img: string;
  alt: string;
  legs: ScenarioLeg[];
  fact: string;
  cta: string;
}

const BASE = import.meta.env.BASE_URL;
const hm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** A summer day of the given weekday offset from the package's mid-July Wednesday, inside the package. */
function summerDay(index: SearchIndex, offset: number) {
  const wednesday = pickDate(index, 'summer');
  const wanted = addDays(wednesday, offset);
  return inPackage(index, wanted) ? wanted : wednesday;
}

function asLeg(index: SearchIndex, leg: Leg, fromId: string, toId: string): ScenarioLeg {
  const names = namesOf(index);
  return { dep: leg.dep, arr: leg.arr, from: names.get(fromId) ?? '', to: names.get(toId) ?? '', between: leg.between, category: leg.category };
}

function lucerneDay(index: SearchIndex): Scenario | null {
  const date = summerDay(index, 4); // a Sunday
  const day = dayOf(index, date);
  const out = legsBetween(day, LUZERN, VITZNAU);
  const l1 = out.find((l) => l.dep >= 600);
  if (!l1) return null;
  const across = legsBetween(day, VITZNAU, BRUNNEN);
  const l2 = across.find((l) => l.dep >= Math.max(l1.arr + 90, 780)) ?? across.find((l) => l.dep >= l1.arr + 30);
  if (!l2) return null;
  const home = legsBetween(day, BRUNNEN, LUZERN);
  const l3 = home.find((l) => l.dep >= Math.max(l2.arr + 120, 990)) ?? home.find((l) => l.dep >= l2.arr + 20);
  if (!l3) return null;
  const last = home[home.length - 1];
  const weekday = weekdayOf(date);
  return {
    id: 'lucerne',
    lakeId: LUCERNE,
    lake: 'Lake Lucerne',
    tab: `A ${weekday} on Lake Lucerne`,
    place: 'Luzern · Vitznau · Brunnen',
    title: 'Up the lake, a stop for the Rigi, home by boat.',
    date,
    img: `${BASE}lakes/lake-lucerne.jpg`,
    alt: 'Lake Lucerne on a summer day',
    legs: [asLeg(index, l1, LUZERN, VITZNAU), asLeg(index, l2, VITZNAU, BRUNNEN), asLeg(index, l3, BRUNNEN, LUZERN)],
    fact: `Vitznau is where Europe’s first mountain railway starts up the Rigi; it opened on 21 May 1871. The last boat from Brunnen to Luzern that ${weekday} leaves at ${hm(last.dep)}.`,
    cta: 'Search trips on Lake Lucerne',
  };
}

function genevaEvening(index: SearchIndex): Scenario | null {
  const date = summerDay(index, 3); // a Saturday
  const day = dayOf(index, date);
  const out = legsBetween(day, OUCHY, EVIAN);
  const l1 = out.find((l) => l.dep >= 1020) ?? out.find((l) => l.dep >= 900);
  if (!l1) return null;
  const back = legsBetween(day, EVIAN, OUCHY).filter((l) => l.dep >= l1.arr + 60);
  if (!back.length) return null;
  const l2 = back[back.length - 1];
  return {
    id: 'geneva',
    lakeId: 'lake-geneva',
    lake: 'Lake Geneva',
    tab: 'Evening on Lake Geneva',
    place: 'Ouchy · Evian',
    title: 'Across to France for dinner, back with the last boat.',
    date,
    img: `${BASE}lakes/lake-geneva-dark.jpg`,
    alt: 'Lake Geneva in the evening',
    legs: [asLeg(index, l1, OUCHY, EVIAN), asLeg(index, l2, EVIAN, OUCHY)],
    fact: `Evian is on the French shore, ${l1.arr - l1.dep} minutes from Lausanne-Ouchy by boat. The ${hm(l2.dep)} is the last boat back that ${weekdayOf(date)}.`,
    cta: 'Search trips on Lake Geneva',
  };
}

function constanceFerry(index: SearchIndex): Scenario | null {
  const date = summerDay(index, 1); // a Thursday
  const day = dayOf(index, date);
  let from = ROMANSHORN_FERRY;
  let to = FRIEDRICHSHAFEN_FERRY;
  let over = legsBetween(day, from, to);
  if (!over.length) {
    from = ROMANSHORN;
    to = FRIEDRICHSHAFEN;
    over = legsBetween(day, from, to);
  }
  const l1 = over.find((l) => l.dep >= 540);
  if (!l1) return null;
  const back = legsBetween(day, to, from);
  const l2 = back.find((l) => l.dep >= Math.max(1020, l1.arr + 60)) ?? back.find((l) => l.dep >= l1.arr + 60);
  if (!l2) return null;
  const ferry = l1.category === 'FAE';
  const names = namesOf(index);
  return {
    id: 'constance',
    lakeId: 'lake-constance',
    lake: 'Lake Constance',
    tab: 'Across Lake Constance',
    place: `${names.get(from)} · ${names.get(to)}`,
    title: ferry ? 'Switzerland to Germany on the car ferry, on foot.' : 'Switzerland to Germany across the lake.',
    date,
    img: `${BASE}lakes/lake-constance.jpg`,
    alt: 'Lake Constance on a summer day',
    legs: [asLeg(index, l1, from, to), asLeg(index, l2, to, from)],
    fact: `${ferry ? 'The car ferry takes foot passengers too: ' : ''}${over.length} trips from ${names.get(from)} that ${weekdayOf(date)}, the first at ${hm(over[0].dep)} and the last at ${hm(over[over.length - 1].dep)}. In the main part of Lake Constance the border has never been agreed.`,
    cta: 'Search trips on Lake Constance',
  };
}

/** The three days, each once its lake has loaded; a lake without the trips is left out. */
export function useScenarios(): { scenarios: Scenario[]; loading: boolean } {
  const lucerne = useLakeIndex(LUCERNE);
  const geneva = useLakeIndex('lake-geneva');
  const constance = useLakeIndex('lake-constance');
  return useMemo(() => {
    const list = [lucerne && lucerneDay(lucerne), geneva && genevaEvening(geneva), constance && constanceFerry(constance)];
    return { scenarios: list.filter((s): s is Scenario => Boolean(s)), loading: !lucerne || !geneva || !constance };
  }, [lucerne, geneva, constance]);
}
