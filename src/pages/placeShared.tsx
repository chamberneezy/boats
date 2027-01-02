// What the pier and route pages share: the lake packages they read, and how they write days, times
// and trip lengths.
import { useEffect, useState } from 'react';
import type { EventMap } from '../analytics/events';
import { track } from '../analytics/track';
import { Link } from 'react-router';
import { minutesIn, type UiLang } from '../i18n/i18n';
import { pierPlace } from '../places';
import { getTimetable } from '../timetable/client';
import type { SearchIndex } from '../timetable/search';
import { zurichEpochSeconds } from '../timetable/zurich';
import { formatDayLabel } from '../utils';

/** The search indexes of these lakes' packages: null while loading, 'failed' when none could be read. */
export function useIndexes(lakeIds: string[]): SearchIndex[] | null | 'failed' {
  const key = lakeIds.join(',');
  const [state, setState] = useState<{ key: string; value: SearchIndex[] | 'failed' } | null>(null);
  useEffect(() => {
    let cancelled = false;
    Promise.all(key.split(',').filter(Boolean).map((lakeId) => getTimetable(lakeId))).then((loaded) => {
      if (cancelled) return;
      const indexes = loaded.flatMap((one) => (one ? [one.index] : []));
      setState({ key, value: indexes.length ? indexes : 'failed' });
    });
    return () => {
      cancelled = true;
    };
  }, [key]);
  return state?.key === key ? state.value : null;
}

/** A stop's name as riders see it: the directory's, else the package's own short name. */
export function stopName(indexes: SearchIndex[], stopId: string): string {
  return pierPlace(stopId)?.name ?? indexes.flatMap((index) => index.pkg.stops).find((stop) => stop.id === stopId)?.shortName ?? stopId;
}

/** "Thursday 18 December" in the page's language, for a YYYY-MM-DD date. */
export const dayLabel = (date: string, locale: string) => formatDayLabel(zurichEpochSeconds(date, 12 * 3600), locale);

/** "09:20" for seconds after midnight (a time past midnight wraps). */
export function clock(seconds: number): string {
  const minutes = Math.round(seconds / 60) % (24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** "41 min", "2 h 5 min": the site's way of writing a trip's length. */
export function tripLength(seconds: number, lang: UiLang = 'en'): string {
  return minutesIn(Math.round(seconds / 60), lang);
}

export const PLACE_TABLE = 'w-full border-collapse font-body text-[14px] leading-5 text-deep-lake md:text-[15px]';
export const PLACE_TH = 'border-b border-hairline px-3 py-3 text-start align-bottom font-display text-[13px] font-medium text-stone-grey md:px-4';
export const PLACE_TD = 'border-b border-hairline px-3 py-2.5 align-top md:px-4';
export const PLACE_LINK = 'text-alpine-sky underline-offset-2';

/** The page's one gold call to action, in a card with a line of text beside it. */
export function PlaceCta({ title, text, to, label, link }: { title: string; text?: string; to: string; label: string; link?: EventMap['select_link'] }) {
  return (
    <div className="mt-6 flex flex-col gap-3 rounded-[16px] bg-surface-card p-5 shadow-card md:mt-10 md:flex-row md:items-center md:justify-between md:p-6">
      <div>
        <div className="font-display text-lg font-medium text-deep-lake">{title}</div>
        {text && <div className="font-body text-sm text-stone-grey">{text}</div>}
      </div>
      <Link
        to={to}
        state={link ? { ui_location: link.ui_location } : undefined}
        onClick={() => link && track('select_link', link)}
        className="inline-flex h-11 shrink-0 items-center justify-center rounded-[10px] bg-sunline-gold px-6 font-display text-[15px] font-medium text-white no-underline"
      >
        {label}
      </Link>
    </div>
  );
}
