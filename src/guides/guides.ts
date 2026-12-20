// The lake guides (owner, 2026-10-19): one page per lake at /lakes/<slug>, written for travellers
// and for search engines and AI answers, web only. Each guide's text is Markdown in
// src/content/lakes/<lake-id>.en.md (its first line the H1); its sources are kept with the drafts
// (private), every claim checked before publishing. A file there is a guide: its page, its card
// on /lakes and its title follow from it. A lake without a file is listed without a link.
// Other languages (2026-12-13): src/content/lakes/<lake-id>.<lang>.md, its address and lake name
// from src/i18n/i18n.ts. A translated file starts with a header giving its search-result line:
//   ---
//   description: ...
//   ---
// (English may have one too; without it, DESCRIPTIONS below.)

import { popularRoutes, type RoutePlace } from '../places';
import { guidePathIn, isLang, lakeNameIn, lakesPathIn, LAKE_SLUGS, LANGS, type Lang } from '../i18n/i18n';

const FILES = import.meta.glob<string>('../content/lakes/*.md', { query: '?raw', import: 'default', eager: true });

export interface LakeGuide {
  lakeId: string;
  lang: Lang;
  /** The address's last part: /lakes/<slug>, /de/see/<slug>. */
  slug: string;
  /** The page's address. */
  path: string;
  /** The browser tab and search result title. */
  title: string;
  /** The search result's description. */
  description: string;
  markdown: string;
}

// The search result's line under the title; a lake not listed gets the general one.
const DESCRIPTIONS: Record<string, string> = {
  'lake-lucerne':
    'Lake Lucerne boats: where they go, how long trips take, how often they run in summer and winter, the paddle steamers, and which tickets and passes are valid.',
  'lake-geneva':
    'Lake Geneva boat timetable: CGN trips from Lausanne, Geneva and Montreux to Evian and Yvoire, journey times, summer and winter boats, tickets and passes.',
  'lake-zurich':
    'Lake Zurich boat trips and timetable: ZSG routes from Zurich to Rapperswil, journey times, summer and winter boats, ZVV tickets and passes.',
  'lake-constance':
    'Lake Constance boat timetable: trips between Konstanz, Mainau, Meersburg, Lindau, Bregenz and Romanshorn, times, summer and winter boats, tickets and passes.',
  'lake-thun':
    'Lake Thun boats from Thun to Spiez and Interlaken West: trip times, boats per day in summer and winter, the Blümlisalp steamer, tickets and passes.',
  'lake-brienz':
    'Lake Brienz boats from Interlaken Ost to Iseltwald, Giessbach and Brienz: trip times, boats per day, the April–December season, tickets and passes.',
  'lake-neuchatel':
    'Lake Neuchâtel boat trips: LNM routes from Neuchâtel to Murten, Estavayer and Biel, trip times, summer boats per day, seasons and tickets.',
  'lake-murten':
    'Lake Murten boat trips: the round trip from Murten, boats through the Broye canal to Neuchâtel, trip times, summer boats per day and tickets.',
  'lake-maggiore':
    'Lake Maggiore boats on the Swiss shore: Locarno, Ascona, the Brissago Islands and Cannobio, with trip times, summer and winter timetables, and tickets.',
  'lake-lugano':
    'Lake Lugano boats: Lugano to Gandria, Morcote, Porto Ceresio and Porlezza, how long trips take, when the boats run, and which passes are valid.',
  'lake-zug':
    'Lake Zug boats: round trips from Zug to Arth, trip times, the April–November season, special cruises, and which tickets and passes are valid.',
  'lake-biel':
    'Lake Biel boat trips: BSG boats from Biel to St. Peter’s Island, Erlach, Solothurn and Murten, trip times, Sunday winter boats and tickets.',
};

const fallbackDescription = (lakeId: string) =>
  DESCRIPTIONS[lakeId] ??
  `${lakeNameIn(lakeId, 'en')} boats: where they go, how long trips take, how often they run in summer and winter, and which tickets and passes are valid.`;

/** The optional header block ("---" lines) of a guide: its fields and the text after it. */
function splitHeader(raw: string): { fields: Record<string, string>; markdown: string } {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) return { fields: {}, markdown: raw };
  const fields = Object.fromEntries(
    match[1].split('\n').flatMap((line) => {
      const field = line.match(/^(\w+):\s*(.+)$/);
      return field ? [[field[1], field[2].trim()]] : [];
    }),
  );
  return { fields, markdown: raw.slice(match[0].length) };
}

export const LAKE_GUIDES: LakeGuide[] = Object.entries(FILES).flatMap(([file, raw]) => {
  const match = file.match(/([\w-]+)\.(\w+)\.md$/);
  const lakeId = match?.[1];
  const lang = match?.[2];
  if (!lakeId || !isLang(lang) || !LAKE_SLUGS[lakeId]) return [];
  const { fields, markdown } = splitHeader(raw);
  const description = fields.description ?? (lang === 'en' ? fallbackDescription(lakeId) : null);
  if (!description) return []; // A translation without its description is not ready.
  const h1 = markdown.match(/^# (.+)$/m)?.[1] ?? lakeNameIn(lakeId, lang);
  return [{ lakeId, lang, slug: LAKE_SLUGS[lakeId][lang], path: guidePathIn(lakeId, lang), title: `${h1} — Lacus`, description, markdown }];
});

/** Languages with at least one guide: the ones the site is published in. */
export const GUIDE_LANGS: Lang[] = LANGS.filter((lang) => LAKE_GUIDES.some((guide) => guide.lang === lang));

export const LAKES_PATH = lakesPathIn('en');

export const guideForLake = (lakeId: string, lang: Lang = 'en') =>
  LAKE_GUIDES.find((guide) => guide.lakeId === lakeId && guide.lang === lang);
export const guideBySlug = (slug: string | undefined, lang: Lang = 'en') =>
  LAKE_GUIDES.find((guide) => guide.slug === slug && guide.lang === lang);
/** A lake's guide in every language it has, English first. */
export const guideVersions = (lakeId: string) =>
  LANGS.flatMap((lang) => LAKE_GUIDES.filter((guide) => guide.lakeId === lakeId && guide.lang === lang));

let routesMemo: { key: unknown; routes: RoutePlace[] } | null = null;
/** The routes with a page of their own (src/places.ts): the English guides' popular trips, both ways. */
export function routePages(): RoutePlace[] {
  const english = LAKE_GUIDES.filter((guide) => guide.lang === 'en');
  if (!routesMemo) routesMemo = { key: english, routes: popularRoutes(english) };
  return routesMemo.routes;
}
