// The twelve characters: what this proposal says about each lake beyond the data. Figures and facts
// come from src/data/lakeFacts.json (reviewed, from each lake's Wikipedia article); the greetings are
// only the plain, certain ones of each language area (Swiss German, French, Italian; Grüss Gott on the
// German and Austrian shores of Lake Constance). No dialect guesses.
import lakeFacts from '../../../data/lakeFacts.json';
import { LAKE_LIST, lakePhoto } from '../kit';

export interface Character {
  hello: string;
  helloLang: string;
  where: string;
  mood: string;
  fact: number; // which of the lake's reviewed facts to show
  shared?: string; // the lake whose piers and trips this lake's package shares (one network)
}

const SWISS_GERMAN = { hello: 'Grüezi', helloLang: 'hello in Swiss German' };
const FRENCH = { hello: 'Bonjour', helloLang: 'hello in French' };
const ITALIAN = { hello: 'Buongiorno', helloLang: 'hello in Italian' };
const BOTH = { hello: 'Grüezi · Bonjour', helloLang: 'hello in Swiss German and in French' };

export const CHARACTERS: Record<string, Character> = {
  'lake-lucerne': { ...SWISS_GERMAN, where: 'Central Switzerland', mood: 'Paddle steamers, steep shores and a new arm of the lake behind every point.', fact: 1 },
  'lake-geneva': { ...FRENCH, where: 'Switzerland · France', mood: 'Open water as wide as a sea, with France on the far shore.', fact: 2 },
  'lake-zurich': { ...SWISS_GERMAN, where: 'Zurich region', mood: 'A city lake that runs on and on, from village to village.', fact: 0 },
  'lake-zug': { ...SWISS_GERMAN, where: 'Central Switzerland', mood: 'Quiet water and short trips below the Rigi.', fact: 0 },
  'lake-thun': { ...SWISS_GERMAN, where: 'Bernese Oberland', mood: 'Castles on the shore and snow peaks straight ahead.', fact: 0 },
  'lake-brienz': { ...SWISS_GERMAN, where: 'Bernese Oberland', mood: 'Turquoise, deep and very still.', fact: 1 },
  'lake-neuchatel': { ...FRENCH, where: 'Jura & Three-Lakes', mood: 'Long, calm water at the foot of the Jura.', fact: 0, shared: 'Lake Murten' },
  'lake-biel': { ...BOTH, where: 'Jura & Three-Lakes', mood: 'Vineyards above the water, and two languages on its shores.', fact: 0 },
  'lake-murten': { ...BOTH, where: 'Jura & Three-Lakes', mood: 'A small, gentle lake beside a walled town.', fact: 1, shared: 'Lake Neuchâtel' },
  'lake-constance': {
    hello: 'Grüezi · Grüss Gott',
    helloLang: 'hello on the Swiss shore, then on the German and Austrian shores',
    where: 'Switzerland · Germany · Austria',
    mood: 'Harbours and islands, and three countries around one lake.',
    fact: 2,
  },
  'lake-lugano': { ...ITALIAN, where: 'Switzerland · Italy', mood: 'A winding lake of steep villages, with Italy round the bend.', fact: 1 },
  'lake-maggiore': { ...ITALIAN, where: 'Switzerland · Italy', mood: 'The warm south: palms, gardens and islands.', fact: 0 },
};

const FALLBACK: Character = { hello: '', helloLang: '', where: '', mood: '', fact: 0 };

interface FactsEntry {
  areaKm2: number | null;
  maxDepthM: number | null;
  facts: { en: string }[];
}
const FACTS = (lakeFacts as unknown as { lakes: Record<string, FactsEntry> }).lakes;

export interface TwelveLake {
  id: string;
  name: string; // "Lake Thun"
  short: string; // "Thun"
  local: string; // "Thunersee"
  photo: string;
  evening: string;
  character: Character;
  fact: string | null;
  areaKm2: number | null;
  maxDepthM: number | null;
}

export function twelveLakes(): TwelveLake[] {
  return LAKE_LIST.map((lake) => {
    const character = CHARACTERS[lake.id] ?? FALLBACK;
    const facts = FACTS[lake.id];
    return {
      id: lake.id,
      name: lake.name,
      short: lake.name.replace(/^Lake /, ''),
      local: lake.localName,
      photo: lakePhoto(lake.id),
      evening: lakePhoto(lake.id, true),
      character,
      fact: facts?.facts[character.fact]?.en ?? facts?.facts[0]?.en ?? null,
      areaKm2: facts?.areaKm2 ?? null,
      maxDepthM: facts?.maxDepthM ?? null,
    };
  });
}

export const pad2 = (n: number) => String(n).padStart(2, '0');

/** "Wednesday 14 July 2027" for a YYYY-MM-DD date (a calendar date, no time zone involved). */
export function longDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
/** "14 July" */
export function shortDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}
