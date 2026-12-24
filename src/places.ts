// Pier and route pages (owner, 2026-12-18: pages for each pier and route, for search engines and AI
// answers). Pure and Node-importable, so the pre-render (scripts/prerender.mjs) lists exactly the
// pages the app shows.
//
//   /pier/weggis                    a pier: where its boats go, the day's boats  (de /de/steg/weggis,
//                                   fr /fr/debarcadere/weggis, it /it/approdo/weggis)
//   /boat/luzern-to-weggis          one trip between two piers, the day's boats (de
//                                   /de/schiff/luzern-nach-weggis, fr /fr/bateau/luzern-a-weggis,
//                                   it /it/battello/luzern-a-weggis)
//
// Every pier of the directory has a page (one per pier id, even where two lakes' boats call: the
// Three-Lakes piers are on Lake Biel's list and on Lake Neuchâtel and Murten's). A pier's slug is its
// short name folded to ASCII (ä -> ae); a name two piers share (Bellevue in Zurich and Geneva) gets
// the lake's English slug after it. Route pages: the popular trips of the English lake guides, both
// ways (the guides' "Popular trips" tables); another pair of piers on one lake still opens, but is
// not pre-rendered or linked.

import { getDirectory } from './directory.ts';
import { LAKE_SLUGS, pagePathIn, type UiLang } from './i18n/i18n.ts';
import { isExactPierName, searchPiers } from './piers.ts';
import type { PierOption } from './types.ts';

export interface PierPlace {
  id: string;
  name: string;
  fullName?: string;
  slug: string;
  /** Every lake whose boats call here, in directory order (Home order). */
  lakeIds: string[];
  /** One lake per pier list that holds this pier: the packages to read its boats from. */
  packageLakeIds: string[];
  hasMultiplePiers: boolean;
}

export interface RoutePlace {
  lakeId: string;
  from: string;
  to: string;
}

/** The word between the two piers of a route address. */
const ROUTE_JOIN: Record<UiLang, string> = { en: 'to', de: 'nach', fr: 'a', it: 'a', ar: 'to', ja: 'to', zh: 'to', hi: 'to' };

export function slugify(name: string): string {
  return name
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/Ä/g, 'Ae')
    .replace(/Ö/g, 'Oe')
    .replace(/Ü/g, 'Ue')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

let built: { directory: object; places: PierPlace[]; byId: Map<string, PierPlace>; bySlug: Map<string, PierPlace> } | null = null;

function placesNow() {
  const directory = getDirectory();
  if (built?.directory === directory) return built;
  const byId = new Map<string, PierPlace>();
  for (const lake of directory.lakes) {
    for (const pier of directory.pierLists[lake.piers] ?? []) {
      let place = byId.get(pier.id);
      if (!place) {
        place = {
          id: pier.id,
          name: pier.name,
          ...(pier.fullName ? { fullName: pier.fullName } : {}),
          slug: slugify(pier.name),
          lakeIds: [],
          packageLakeIds: [],
          hasMultiplePiers: Boolean(pier.hasMultiplePiers),
        };
        byId.set(pier.id, place);
      }
      place.lakeIds.push(lake.id);
      // Lakes sharing one pier list (Neuchâtel, Murten) publish the same package: read it once.
      const sharesList = place.packageLakeIds.some((other) => directory.lakes.find((l) => l.id === other)?.piers === lake.piers);
      if (!sharesList) place.packageLakeIds.push(lake.id);
    }
  }
  const places = [...byId.values()];
  const count = new Map<string, number>();
  for (const place of places) count.set(place.slug, (count.get(place.slug) ?? 0) + 1);
  for (const place of places) {
    if (count.get(place.slug)! > 1) place.slug = `${place.slug}-${LAKE_SLUGS[place.lakeIds[0]]?.en ?? place.lakeIds[0]}`;
  }
  built = { directory, places, byId, bySlug: new Map(places.map((place) => [place.slug, place])) };
  return built;
}

/** Every pier with a page, in directory order. */
export const allPierPlaces = (): PierPlace[] => placesNow().places;
export const pierPlace = (id: string | null | undefined): PierPlace | undefined => (id ? placesNow().byId.get(id) : undefined);
export const pierPlaceBySlug = (slug: string | undefined): PierPlace | undefined => (slug ? placesNow().bySlug.get(slug) : undefined);

/** A pier page's address: /pier/weggis, /de/steg/weggis ... */
export const pierPagePath = (pierId: string, lang: UiLang = 'en') => `${pagePathIn('pier', lang)}/${pierPlace(pierId)?.slug ?? pierId}`;

/** A route page's address: /boat/luzern-to-weggis, /de/schiff/luzern-nach-weggis ... */
export const routePagePath = (fromId: string, toId: string, lang: UiLang = 'en') =>
  `${pagePathIn('boat', lang)}/${pierPlace(fromId)?.slug ?? fromId}-${ROUTE_JOIN[lang]}-${pierPlace(toId)?.slug ?? toId}`;

/** The lakes both piers' boats serve, in directory order: a route exists on the first. */
export const sharedLakes = (fromId: string, toId: string): string[] => {
  const to = pierPlace(toId);
  return (pierPlace(fromId)?.lakeIds ?? []).filter((lakeId) => to?.lakeIds.includes(lakeId));
};

/** The two piers of a route address in that language, when both are piers of one lake. */
export function parseRouteSlug(slug: string | undefined, lang: UiLang): { from: PierPlace; to: PierPlace; lakeId: string } | null {
  if (!slug) return null;
  const join = `-${ROUTE_JOIN[lang]}-`;
  // A pier's slug may itself hold the joining word ("...-a-..."): try every place it could split.
  for (let at = slug.indexOf(join); at > 0; at = slug.indexOf(join, at + 1)) {
    const from = pierPlaceBySlug(slug.slice(0, at));
    const to = pierPlaceBySlug(slug.slice(at + join.length));
    if (!from || !to || from.id === to.id) continue;
    const lakeId = sharedLakes(from.id, to.id)[0];
    if (lakeId) return { from, to, lakeId };
  }
  return null;
}

/** A pier of the lake by the name a guide uses ("Küssnacht am Rigi", "Gersau (car ferry)"). */
export function pierNamed(lakeId: string, text: string): PierOption | undefined {
  // The name as written first ("Môtier (Vully)"), then without a note in brackets ("(car ferry)").
  const exact = searchPiers(lakeId, text.trim()).find((pier) => isExactPierName(pier, text));
  if (exact) return exact;
  const name = text.replace(/\s*\(.*\)\s*$/, '').trim();
  const candidates = searchPiers(lakeId, name.split(/[\s-]/)[0]);
  return (
    candidates.find((pier) => isExactPierName(pier, name)) ??
    candidates.find((pier) => name.startsWith(`${pier.name} `)) ??
    searchPiers(lakeId, name).find((pier) => isExactPierName(pier, name))
  );
}

/** The From and To names of an English guide's "Popular trips" table. */
export function popularTripNames(markdown: string): [string, string][] {
  const section = markdown.split(/^## Popular trips\s*$/m)[1]?.split(/^## /m)[0] ?? '';
  return section
    .split('\n')
    .filter((line) => line.startsWith('|') && !/^\|\s*From\s*\|/.test(line) && !/^\|\s*-/.test(line))
    .map((line) => line.split('|').slice(1, 3).map((cell) => cell.trim()) as [string, string]);
}

/**
 * The routes with a page: every popular trip of the English guides, both ways, once each. A row whose
 * piers cannot be named is left out (and fails pipeline/tests/places.test.ts).
 */
export function popularRoutes(guides: { lakeId: string; markdown: string }[]): RoutePlace[] {
  const seen = new Set<string>();
  const routes: RoutePlace[] = [];
  for (const { lakeId, markdown } of guides) {
    for (const [fromName, toName] of popularTripNames(markdown)) {
      const from = pierNamed(lakeId, fromName);
      const to = pierNamed(lakeId, toName);
      if (!from || !to || from.id === to.id) continue;
      for (const [a, b] of [
        [from.id, to.id],
        [to.id, from.id],
      ]) {
        if (seen.has(`${a}>${b}`)) continue;
        seen.add(`${a}>${b}`);
        routes.push({ lakeId, from: a, to: b });
      }
    }
  }
  return routes;
}
