// The page on show in another language, for the menu's language switch: the same search, trip,
// Timetables, Help, About page or Home, the same lake's guide (or that language's lakes overview when the
// guide is not written in it yet), keeping the search's query. English, German, French and Italian:
// the languages the whole site is in.
import { matchPath } from 'react-router';
import { guideForLake } from '../guides/guides';
import { parseRouteSlug, pierPagePath, pierPlaceBySlug, routePagePath } from '../places';
import { ACCOUNT_PATH } from '../routes';
import { homePathIn, isHomePath, pageLang } from '../siteHome';
import {
  guideRouteIn,
  lakeIdForSlug,
  lakeIdFromSlug,
  lakePageRouteIn,
  lakeSlugIn,
  lakesPathIn,
  pagePathIn,
  UI_LANGS,
  uiLangOf,
  type UiLang,
} from './i18n';

const SIMPLE_PAGES = ['schedules', 'help', 'about', 'legal', 'privacy', 'planner'] as const;

export function pathInLang(pathname: string, search: string, target: UiLang): string {
  const from = pageLang(pathname);
  const ui = uiLangOf(from);
  const overview = lakesPathIn(target);

  // A guide (Swiss German guides included): that lake's guide in the target language, if written.
  const guide = matchPath(guideRouteIn(from), pathname);
  if (guide) {
    const lakeId = lakeIdForSlug(guide.params.slug, from) ?? (from === 'en' ? `lake-${guide.params.slug}` : undefined);
    return (lakeId && guideForLake(lakeId, target)?.path) || overview;
  }
  if (pathname === lakesPathIn(from)) return overview;

  for (const page of ['search', 'trip'] as const) {
    const match = matchPath(lakePageRouteIn(page, ui), pathname);
    const lakeId = match && lakeIdFromSlug(match.params.lake, ui);
    if (lakeId) return `${pagePathIn(page, target)}/${lakeSlugIn(lakeId, target)}${search}`;
  }
  // A pier's page keeps its slug; a route's page is the same two piers in the target's words.
  const pier = matchPath(`${pagePathIn('pier', ui)}/:slug`, pathname);
  const place = pier && pierPlaceBySlug(pier.params.slug);
  if (place) return pierPagePath(place.id, target);
  const boat = matchPath(`${pagePathIn('boat', ui)}/:slug`, pathname);
  const route = boat && parseRouteSlug(boat.params.slug, ui);
  if (route) return routePagePath(route.from.id, route.to.id, target);
  for (const page of SIMPLE_PAGES) {
    if (pathname === pagePathIn(page, ui)) return pagePathIn(page, target);
  }
  // Home is in every language (2026-12-24); the account page is in English only.
  if (isHomePath(pathname)) return homePathIn(target);
  if (pathname.startsWith(ACCOUNT_PATH)) return target === 'en' ? pathname : overview;
  return overview;
}

/** The page on show in each of the site's languages, in the switch's order. */
export const pageInEveryLang = (pathname: string, search: string) =>
  UI_LANGS.map((lang) => ({ lang, path: pathInLang(pathname, search, lang) }));
