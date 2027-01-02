// `usePageView`: each page component says once what it is (GA4 measurement plan, "Views"). The view
// is sent after React has drawn the page and set its title, once per real view: StrictMode's double
// effects, re-renders and filter changes keep the same identity and send nothing new.
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { pageLang } from '../siteHome';
import { activeNotices, getNotices } from '../notices';
import { todayDateString } from '../utils';
import type { PageType } from './events';
import { ANALYTICS_ON, pageView, type PageContextInput } from './track';

/** The view's identity: the path plus the query keys that define the page (never the whole query). */
export function viewIdentity(pathname: string, search: string, keys: readonly string[] = []): string {
  const params = new URLSearchParams(search);
  return [pathname, ...keys.map((key) => `${key}=${params.get(key) ?? ''}`)].join('|');
}

export interface PageViewInput extends Omit<PageContextInput, 'content_language' | 'page_type' | 'has_active_notice'> {
  /** Date the page's notices are read for (results: the searched date); default today. */
  noticeDate?: string;
}

/**
 * Sends the page's `page_view`. `pageType` null = not ready yet (a trip still loading). `keys` are the
 * query keys that make it another page (results: from, to, date, time).
 */
export function usePageView(pageType: PageType | null, input: PageViewInput = {}, keys: readonly string[] = []): void {
  const { pathname, search } = useLocation();
  const identity = pageType ? `${pageType}|${viewIdentity(pathname, search, keys)}` : null;
  const latest = useRef<PageContextInput | null>(null);
  if (ANALYTICS_ON && pageType) {
    const { noticeDate, ...rest } = input;
    const lakeId = rest.lake_id;
    latest.current = {
      ...rest,
      page_type: pageType,
      content_language: pageLang(pathname),
      has_active_notice: lakeId ? activeNotices(getNotices(), lakeId, noticeDate ?? todayDateString()).length > 0 : undefined,
    };
  }
  useEffect(() => {
    if (!ANALYTICS_ON || !identity) return;
    // After this render's effects (the page's title among them).
    const handle = window.setTimeout(() => latest.current && pageView(identity, latest.current), 0);
    return () => window.clearTimeout(handle);
  }, [identity]);
}
