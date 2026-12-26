// What a card says about a pier besides its numbers. Only well-documented facts, each with where it
// comes from; the lake's own sentences are the reviewed ones in src/data/lakeFacts.json. A pier
// without one here gets only what the timetable says about it.
import lakeFacts from '../../../data/lakeFacts.json';
import { VESSELS } from '../../../data/vessels';

type FactsFile = { lakes: Record<string, { areaKm2: number; maxDepthM: number; elevationM: number; facts: { en: string }[] }> };
export const LAKE_FACTS = (lakeFacts as unknown as FactsFile).lakes;

const lucerne = LAKE_FACTS['lake-lucerne']?.facts.map((f) => f.en) ?? [];
const LAKE_SOURCE = 'Wikipedia, Lake Lucerne';

export interface PierFact {
  text: string;
  source: string;
}

/** Facts by the pier's short name. */
export const PIER_FACTS: Record<string, PierFact> = {
  ...(lucerne[0] ? { Luzern: { text: lucerne[0], source: LAKE_SOURCE } } : {}),
  Verkehrshaus: {
    text: 'The pier is named after the Swiss Museum of Transport, the Verkehrshaus, on the shore beside it.',
    source: 'Wikipedia, Swiss Museum of Transport',
  },
  Vitznau: {
    text: 'Europe’s first mountain railway climbs the Rigi from Vitznau. It opened on 21 May 1871.',
    source: 'Wikipedia, Vitznau–Rigi railway',
  },
  Treib: {
    text: 'A small funicular climbs from Treib to the village of Seelisberg, high above the lake.',
    source: 'Wikipedia, Treib–Seelisberg funicular',
  },
  ...(lucerne[2]
    ? { Brunnen: { text: `${lucerne[2]} From Brunnen it heads south, down the arm called the Urnersee.`, source: `${LAKE_SOURCE}; Lacus timetable data` } }
    : {}),
  ...(lucerne[1] ? { Rütli: { text: lucerne[1], source: LAKE_SOURCE } } : {}),
  Tellsplatte: {
    text: 'The Tell Chapel stands on the shore here, where the legend says William Tell leapt from the bailiff Gessler’s boat.',
    source: 'Wikipedia, Tell’s Chapel',
  },
};

/** Lake Lucerne's paddle steamers and the year each entered service, from SGV's own fleet pages (src/data/vessels.ts). */
export const STEAMERS: { name: string; year: number }[] = Object.values(VESSELS)
  .filter((v) => v.id.startsWith('ds-') && v.type === 'steam')
  .map((v) => ({ name: v.name.replace(/^DS /, ''), year: Number(/in service since (\d{4})/.exec(v.description)?.[1]) }))
  .filter((s) => Number.isFinite(s.year) && s.year > 1800)
  .sort((a, b) => a.year - b.year);

/** Each lake's figures and one of its reviewed facts (the one the design picked). */
const FACT_PICK: Record<string, number> = {
  'lake-lucerne': 1,
  'lake-geneva': 2,
  'lake-zurich': 2,
  'lake-zug': 1,
  'lake-thun': 1,
  'lake-brienz': 1,
  'lake-neuchatel': 0,
  'lake-biel': 1,
  'lake-murten': 2,
  'lake-constance': 0,
  'lake-lugano': 1,
  'lake-maggiore': 0,
};
export function lakeCard(lakeId: string): { stat: string; fact: string } | null {
  const f = LAKE_FACTS[lakeId];
  if (!f) return null;
  const fact = f.facts[FACT_PICK[lakeId] ?? 0]?.en ?? f.facts[0]?.en ?? '';
  return { stat: `${f.areaKm2.toLocaleString('en-GB')} km² · ${f.maxDepthM} m deep`, fact };
}
