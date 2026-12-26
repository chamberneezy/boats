// The paddle steamers this proposal shows: only the boats of the vessel catalog (src/data/vessels.ts)
// with type 'steam'. Their years, builders, lengths and passenger numbers are read from the
// catalog's descriptions, which come from the operators' own fleet pages (SGV, ZSG, CGN). Nothing
// here is typed in by hand, so a catalog change changes the page.
import { VESSELS } from '../../../data/vessels';
import type { Vessel } from '../../../types';

export interface Steamer {
  id: string;
  name: string; // without the "DS" prefix
  lakeId: string;
  lakeName: string;
  operator: string;
  operatorPage: string; // where the catalog's facts come from, in words
  year: number; // in service since (for a boat built over several years: the last of them)
  yearText: string;
  facts: string[]; // the catalog's own sentences after the first, plus what follows from the list itself
  length: number | null;
  passengers: number | null;
}

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const inWords = (n: number) => WORDS[n] ?? String(n);

const OPERATORS: { prefix: string; lakeId: string; lakeName: string; operator: string }[] = [
  { prefix: 'ds-', lakeId: 'lake-lucerne', lakeName: 'Lake Lucerne', operator: 'SGV' },
  { prefix: 'zsg-', lakeId: 'lake-zurich', lakeName: 'Lake Zurich', operator: 'ZSG' },
  { prefix: 'cgn-', lakeId: 'lake-geneva', lakeName: 'Lake Geneva', operator: 'CGN' },
];

function read(vessel: Vessel): Steamer | null {
  const op = OPERATORS.find((o) => vessel.id.startsWith(o.prefix));
  if (!op) return null;
  const text = vessel.description;
  const since = /in service since (\d{4})/i.exec(text);
  const span = /built (\d{4})-(\d{4})/i.exec(text);
  const year = since ? +since[1] : span ? +span[2] : null;
  if (!year) return null;
  const yearText = since ? `In service since ${since[1]}` : `Built ${span![1]} to ${span![2]}`;
  const length = /([\d.]+) m long/.exec(text);
  const passengers = /(\d[\d,]*) passengers/.exec(text);
  // The first sentence is the kind and the year, shown on their own; keep the rest as written.
  const sentences = text.split(/(?<=\.)\s+/).slice(1).map((s) => s.trim()).filter(Boolean);
  return {
    id: vessel.id,
    name: vessel.name.replace(/^DS\s+/, ''),
    lakeId: op.lakeId,
    lakeName: op.lakeName,
    operator: op.operator,
    operatorPage: `${op.operator}'s own page about the boat`,
    year,
    yearText,
    facts: sentences,
    length: length ? +length[1] : null,
    passengers: passengers ? +passengers[1].replace(/,/g, '') : null,
  };
}

const list = Object.values(VESSELS)
  .filter((v) => v.type === 'steam')
  .map(read)
  .filter((s): s is Steamer => s !== null)
  .sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));

// What follows from the list itself: the oldest and youngest, overall and on each lake.
for (const s of list) {
  const onLake = list.filter((o) => o.lakeId === s.lakeId);
  const extra: string[] = [];
  if (s === list[0]) extra.push(`The oldest of the ${inWords(list.length)} paddle steamers named in Lacus.`);
  else if (s === list[list.length - 1]) extra.push(`The youngest of the ${inWords(list.length)} paddle steamers named in Lacus.`);
  if (onLake.length > 1 && s !== list[0] && s === onLake[0]) extra.push(`The oldest on ${s.lakeName}.`);
  if (onLake.length > 1 && s !== list[list.length - 1] && s === onLake[onLake.length - 1]) extra.push(`The youngest on ${s.lakeName}.`);
  s.facts = [...s.facts, ...extra];
}

export const STEAMERS: Steamer[] = list;
export const NAMED_BOATS = Object.keys(VESSELS).length;

export const capitalised = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Lakes with steamers, in the order of the list's lakes: [lakeId, lakeName, count]. */
export const STEAMER_LAKES: { lakeId: string; lakeName: string; count: number }[] = OPERATORS.map((o) => ({
  lakeId: o.lakeId,
  lakeName: o.lakeName,
  count: list.filter((s) => s.lakeId === o.lakeId).length,
})).filter((l) => l.count > 0);

export const FIRST_YEAR = list.length ? list[0].year : 0;
export const LAST_YEAR = list.length ? list[list.length - 1].year : 0;

/** The record holders of a number field: the value and every boat that has it. */
export function recordOf(field: 'length' | 'passengers'): { value: number; names: string[] } | null {
  const values = list.map((s) => s[field]).filter((v): v is number => v !== null);
  if (!values.length) return null;
  const value = Math.max(...values);
  return { value, names: list.filter((s) => s[field] === value).map((s) => s.name) };
}

export const andList = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** "Wednesday 14 July 2027" from YYYY-MM-DD. */
export function longDate(iso: string): string {
  const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
export const weekdayOf = (iso: string) => DAYS[new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))).getUTCDay()];

/** "2 h 43 min" */
export function duration(minutes: number): string {
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}
