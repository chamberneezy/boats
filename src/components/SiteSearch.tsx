import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { track } from '../analytics/track';
import { guideForLake } from '../guides/guides';
import { Maps, Pier, Search } from '../icons/lacus';
import { LAKES } from '../lakes';
import { foldDiacritics, matchRank, searchAllPiers } from '../piers';
import { lakeNameIn, type Lang } from '../i18n/i18n';
import { useUi } from '../i18n/useUi';
import type { UiStrings } from '../i18n/ui';
import { searchFromPath, searchPath } from '../routes';
import { pageLang } from '../siteHome';
import { useLocation } from 'react-router';

const MAX_PIERS = 8;

interface Result {
  key: string;
  kind: 'lake' | 'pier';
  name: string;
  detail: string;
  to: string;
}

// Lakes first (a lake opens its guide, or its search when it has none), then piers of every lake.
// A pier opens its lake's search with the pier as the origin and the destination list open on where
// boats go from it: someone who types a pier's name is usually standing there.
// In the page's language: lake names and guides in it (a Swiss German reader gets the dialect guide
// where there is one), the search in its words. A lake is found by its name in any language.
function findResults(query: string, lang: Lang, t: UiStrings, ui: ReturnType<typeof useUi>['lang']): Result[] {
  const folded = foldDiacritics(query.trim().toLowerCase());
  if (!folded) return [];
  const lakes = LAKES.flatMap((lake) => {
    const names = new Set([lake.name, lake.localName, lakeNameIn(lake.id, 'de'), lakeNameIn(lake.id, 'fr'), lakeNameIn(lake.id, 'it'), lakeNameIn(lake.id, lang)]);
    const ranks = [...names]
      .map((name) => matchRank(foldDiacritics(name.toLowerCase()), folded))
      .filter((rank): rank is number => rank !== null);
    if (ranks.length === 0) return [];
    const guide = guideForLake(lake.id, lang) ?? guideForLake(lake.id, ui) ?? guideForLake(lake.id);
    const result: Result = {
      key: lake.id,
      kind: 'lake',
      name: lakeNameIn(lake.id, lang),
      detail: guide ? t.lakeGuide : t.navSearch,
      to: guide ? guide.path : searchPath(lake.id, undefined, ui),
    };
    return [{ result, rank: Math.min(...ranks) }];
  })
    .sort((a, b) => a.rank - b.rank)
    .map(({ result }) => result);
  const lakeName = (id: string) => lakeNameIn(id, lang);
  const piers = searchAllPiers(query)
    .slice(0, MAX_PIERS)
    .map(({ pier, lakeId }): Result => ({
      key: `${lakeId}:${pier.id}`,
      kind: 'pier',
      name: pier.name,
      detail: t.tripsFromHere(lakeName(lakeId)),
      to: searchFromPath(lakeId, pier.id, ui),
    }));
  return [...lakes, ...piers];
}

// The menu's search for lakes and piers. `open` is the menu's state: the box is emptied when it closes.
export function SiteSearch({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const lang = pageLang(useLocation().pathname);
  const { lang: ui, t } = useUi();
  const results = useMemo(() => findResults(query, lang, t, ui), [query, lang, t, ui]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  function go(result: Result, method: 'tap' | 'enter') {
    // Analytics: the result picked, never the text typed.
    if (result.kind === 'lake') {
      track('select_content', { content_type: 'lake', content_id: result.key, lake_id: result.key, ui_location: 'menu' });
    } else {
      const [lakeId, pierId] = result.key.split(':');
      track('select_pier', { lake_id: lakeId, pier_id: pierId, pier_role: 'from', ui_location: 'menu', input_method: method });
    }
    onNavigate();
    navigate(result.to);
  }

  return (
    <div>
      <div className="flex items-center gap-3 rounded-[12px] bg-surface-card px-4 py-3 shadow-card">
        <Search className="h-5 w-5 flex-shrink-0 text-stone-grey" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) {
              e.preventDefault();
              go(results[0], 'enter');
            }
          }}
          placeholder={t.siteSearchPlaceholder}
          aria-label={t.siteSearchPlaceholder}
          autoComplete="off"
          className="w-full min-w-0 border-0 bg-transparent p-0 font-body text-base text-deep-lake outline-none placeholder:text-stone-grey"
        />
      </div>

      {query.trim() && (
        <ul className="m-0 mt-3 flex list-none flex-col p-0" aria-label={t.siteSearchResults}>
          {results.map((result) => {
            const Icon = result.kind === 'lake' ? Maps : Pier;
            return (
              <li key={result.key}>
                <button
                  type="button"
                  onClick={() => go(result, 'tap')}
                  className="flex w-full cursor-pointer items-center gap-3 border-0 border-b border-hairline bg-transparent px-1 py-3 text-start"
                >
                  <Icon className="h-5 w-5 flex-shrink-0 text-stone-grey" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display text-lg font-medium text-deep-lake">{result.name}</span>
                    <span className="block truncate font-body text-sm text-stone-grey">{result.detail}</span>
                  </span>
                </button>
              </li>
            );
          })}
          {results.length === 0 && <li className="px-1 py-3 font-body text-sm text-stone-grey">{t.noSiteMatch}</li>}
        </ul>
      )}
    </div>
  );
}
