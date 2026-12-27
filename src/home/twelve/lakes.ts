// The twelve lakes as Home shows them, in the page's language: name, photo, the reviewed fact and
// figures from src/data/lakeFacts.json (from each lake's Wikipedia article, in every language).
// The lines on each lake's character are words, in ./text.
import lakeFacts from '../../data/lakeFacts.json';
import { dataLangOf, lakeInSentence, lakeNameIn, type Lang } from '../../i18n/i18n';
import { LAKE_LIST, lakePhoto } from '../proposals/kit';
import type { LakeId } from './text';

/** Which of the lake's reviewed facts Home shows. */
const FACT: Record<LakeId, number> = {
  'lake-lucerne': 1,
  'lake-geneva': 2,
  'lake-zurich': 0,
  'lake-zug': 0,
  'lake-thun': 0,
  'lake-brienz': 1,
  'lake-neuchatel': 0,
  'lake-biel': 0,
  'lake-murten': 1,
  'lake-constance': 2,
  'lake-lugano': 1,
  'lake-maggiore': 0,
};
/** Lake Neuchâtel and Lake Murten are one network: one package, the same piers and trips. */
const SHARED: Partial<Record<LakeId, LakeId>> = { 'lake-neuchatel': 'lake-murten', 'lake-murten': 'lake-neuchatel' };

interface FactsEntry {
  areaKm2: number | null;
  maxDepthM: number | null;
  facts: Record<string, string>[];
}
const FACTS = (lakeFacts as unknown as { lakes: Record<string, FactsEntry> }).lakes;

export interface TwelveLake {
  id: LakeId;
  name: string; // "Lake Thun", "Thunersee", "lac de Thoune"
  /** The name inside a sentence ("lac de Thoune" in French and Italian sentences). */
  inSentence: string;
  /** English writes the chapter title as a small "Lake" over a large "Thun"; the other languages
   *  write the whole name large. */
  word: string | null;
  title: string;
  /** The chapter bar's short label. */
  chip: string;
  /** The local name, when it differs from the title ("Thunersee" under "Thun"). */
  local: string | null;
  photo: string;
  fact: string | null;
  areaKm2: number | null;
  maxDepthM: number | null;
  /** The other lake of the same network, in the page's language, inside a sentence. */
  shared: string | null;
}

export function twelveLakes(lang: Lang): TwelveLake[] {
  const dataLang = dataLangOf(lang) ?? 'en';
  return LAKE_LIST.map((lake) => {
    const id = lake.id as LakeId;
    const facts = FACTS[id];
    const name = lakeNameIn(id, lang);
    const english = lang === 'en';
    const title = english ? name.replace(/^Lake /, '') : name;
    const fact = facts?.facts[FACT[id] ?? 0] ?? facts?.facts[0];
    const shared = SHARED[id];
    return {
      id,
      name,
      inSentence: lakeInSentence(name, lang),
      word: english ? 'Lake' : null,
      title,
      chip: title,
      local: lake.localName && lake.localName !== title ? lake.localName : null,
      photo: lakePhoto(id),
      fact: fact ? (fact[dataLang] ?? fact.en ?? null) : null,
      areaKm2: facts?.areaKm2 ?? null,
      maxDepthM: facts?.maxDepthM ?? null,
      shared: shared ? lakeInSentence(lakeNameIn(shared, lang), lang) : null,
    };
  });
}

export const pad2 = (n: number) => String(n).padStart(2, '0');

const utc = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
/** "Wednesday 14 July 2027" for a YYYY-MM-DD date, in the page's locale (a calendar date). */
export const longDate = (date: string, locale: string) =>
  utc(date).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** "14 July" */
export const shortDate = (date: string, locale: string) => utc(date).toLocaleDateString(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' });
