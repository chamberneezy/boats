// The only module that writes to `window.dataLayer` (GA4 measurement plan, "dataLayer rules").
// Components call `track(name, params)`; pages call `usePageView(...)` (./usePageView.ts). Names and
// parameters are checked at compile time against ./events.ts.
//
// Dormant unless the build has VITE_GTM_ID and is the lacusapp.ch build or `npm run dev`
// (`__LACUS_ANALYTICS__`, set in vite.config.ts): then the head script (./headScript.ts) is on the
// page. Without it every function here returns at once and nothing is pushed anywhere.
//
// Two namespaces, as the plan says: `page.*` (the page context, set with each `page_view`) and
// `event_params.*` (one event's parameters). Each push first resets its namespace to null, because
// GTM merges pushes into its data model and a key from an earlier push would otherwise linger.
import {
  PARAMS,
  eventParamNames,
  type ConsentRegime,
  type EventMap,
  type EventName,
  type PageType,
  type PageViewParams,
  type ParamDef,
} from './events';
import { CONSENT_STORAGE_KEY } from './headScript';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __LACUS_PRERENDER__?: boolean;
    __lacusLanding?: { location: string; referrer: string };
    __lacusRegime?: ConsentRegime;
    __lacusStarted?: boolean;
    __lacusStartAnalytics?: () => void;
  }
}

declare const __LACUS_ANALYTICS__: boolean | undefined;

/** True on a build with analytics switched on (also while pre-rendering: the privacy notice's words follow it). */
export const ANALYTICS_BUILD: boolean = typeof __LACUS_ANALYTICS__ !== 'undefined' && __LACUS_ANALYTICS__ === true;

/** True only on a build with analytics switched on, in a real visitor's browser (not the pre-render). */
export const ANALYTICS_ON: boolean = ANALYTICS_BUILD && typeof window !== 'undefined' && !window.__LACUS_PRERENDER__ && Boolean(window.__lacusRegime);

const INTERNAL_KEY = 'lacus.internal';

// ---- URL cleaning ------------------------------------------------------------------------------

/** Query keys a sent URL may keep; everything else is dropped (date, time, dep, lacus_internal ...). */
const URL_KEEP = new Set(['from', 'to', 'season', 'length']);

/** The URL with only allow-listed query parameters and `utm_*`, no hash: exact travel times never leave the page. */
export function sanitizeUrl(href: string): string {
  if (!href) return '';
  try {
    const url = new URL(href);
    const kept = new URLSearchParams();
    for (const [key, value] of url.searchParams) if (URL_KEEP.has(key) || key.startsWith('utm_')) kept.append(key, value);
    const query = kept.toString();
    return `${url.origin}${url.pathname}${query ? `?${query}` : ''}`;
  } catch {
    return '';
  }
}

// ---- Consent state -----------------------------------------------------------------------------

export type ConsentChoice = 'granted' | 'denied';

function storedChoice(): ConsentChoice | null {
  try {
    const value = localStorage.getItem(CONSENT_STORAGE_KEY);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

function storeChoice(choice: ConsentChoice) {
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // Private mode: the choice lasts for this page only.
  }
}

export const consentRegime = (): ConsentRegime => window.__lacusRegime ?? 'web_opt_in';
const started = () => window.__lacusStarted === true;

// The banner's state, for `useSyncExternalStore` (./ConsentBanner.tsx).
let bannerOpen = ANALYTICS_ON && storedChoice() === null;
let bannerShown = false;
const listeners = new Set<() => void>();
export const subscribeBanner = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const isBannerOpen = () => bannerOpen;
function setBannerOpen(open: boolean) {
  bannerOpen = open;
  listeners.forEach((listener) => listener());
}

/** "Privacy settings" in the footer and the menu: shows the banner again. */
export function openPrivacySettings() {
  if (ANALYTICS_ON) setBannerOpen(true);
}

// ---- The dataLayer -----------------------------------------------------------------------------

const dl = () => (window.dataLayer ??= []);

interface View {
  identity: string;
  context: PageContextInput;
  location: string;
  referrer: string;
}

/** What a page says about itself; track.ts adds consent, traffic type, location, title and time. */
export interface PageContextInput extends Omit<PageViewParams, 'page_location' | 'page_referrer' | 'page_title'> {
  page_type: PageType;
  content_language: EventMap['change_language']['to_language'];
  has_active_notice?: boolean;
}

let lastIdentity = '';
let current: View | null = null;
let firstView: View | null = null;
let pageLakeId: string | undefined;
let firstViewSent = false;
// Events of a measured visitor that come before the first page_view (it waits for the banner on Swiss
// devices): sent right after it, in order.
const queue: { event: string; params: Record<string, unknown> }[] = [];

/** Leaves out what does not apply (never sent empty) and turns flags into the strings true/false. */
function clean(params: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    out[key] = typeof value === 'boolean' ? String(value) : value;
  }
  return out;
}

// Development only: a value outside its parameter's list is reported in the console.
function check(event: string, params: Record<string, unknown>) {
  if (!import.meta.env.DEV) return;
  for (const [key, value] of Object.entries(params)) {
    const def = (PARAMS as Record<string, ParamDef>)[key];
    if (!def) {
      console.warn('[analytics] unknown parameter', event, key);
      continue;
    }
    const text = String(value);
    const ok =
      def.kind === 'enum'
        ? def.values!.includes(text)
        : def.kind === 'format'
          ? new RegExp(def.pattern!).test(text)
          : def.kind === 'int'
            ? Number.isInteger(value)
            : typeof value === 'number' && Number.isFinite(value);
    if (!ok || text.length > 100) console.warn('[analytics] value outside the plan', event, key, value);
  }
}

function internal(): boolean {
  try {
    return localStorage.getItem(INTERNAL_KEY) === '1';
  } catch {
    return false;
  }
}

function sendView(view: View, referrer: string) {
  const page = clean({
    ...view.context,
    content_group: view.context.page_type,
    consent_regime: consentRegime(),
    traffic_type: internal() ? 'internal' : undefined,
    page_location: view.location,
    page_referrer: referrer,
    page_title: document.title,
    // Read by GTM's `TPL - time_on_page_ms`; not a GA4 parameter.
    page_view_at: Date.now(),
  });
  const { page_view_at: _at, ...sent } = page;
  check('page_view', sent);
  pageLakeId = view.context.lake_id;
  dl().push({ page: null, event_params: null });
  dl().push({ event: 'page_view', page });
  firstViewSent = true;
  for (const item of queue.splice(0)) push(item.event, item.params);
}

function push(event: string, params: Record<string, unknown>) {
  dl().push({ event_params: null });
  dl().push({ event, event_params: params });
}

/** A view may go out now: the tag runs, and a Swiss visitor without a choice has seen the banner. */
const viewMayGo = () => started() && (storedChoice() !== null || bannerShown);

/**
 * One `page_view` per real view. `identity` is the page's path plus the query keys that define it,
 * so StrictMode's double effects, re-renders and filter changes (`replace`) send nothing new.
 * `force` resends it (a page restored from the back-forward cache).
 */
export function pageView(identity: string, context: PageContextInput, force = false): void {
  if (!ANALYTICS_ON) return;
  if (!force && identity === lastIdentity) return;
  lastIdentity = identity;
  const view: View = {
    identity,
    context,
    location: sanitizeUrl(location.href),
    referrer: current ? current.location : sanitizeUrl(window.__lacusLanding?.referrer ?? document.referrer),
  };
  current = view;
  firstView ??= view;
  if (viewMayGo()) sendView(view, view.referrer);
}

/** Sends one event, with the page's lake where the event takes `lake_id` and none was given. */
export function track<K extends EventName>(event: K, params: EventMap[K]): void {
  if (!ANALYTICS_ON || !started()) return;
  const names = eventParamNames(event);
  const given = params as Record<string, unknown>;
  const merged = clean({
    ...(names.includes('lake_id') && given.lake_id === undefined ? { lake_id: pageLakeId } : {}),
    ...given,
  });
  check(event, merged);
  if (!firstViewSent) {
    if (queue.length < 50) queue.push({ event, params: merged });
    return;
  }
  push(event, merged);
}

/** The page type on show, for a `ui_location` that is "this page". */
export const currentPageType = (): PageType | undefined => current?.context.page_type;

// ---- The banner's actions ----------------------------------------------------------------------

/** The banner is on screen: a Swiss visitor's first page_view (and `_ga`) waits for this. */
export function bannerRendered() {
  if (bannerShown) return;
  bannerShown = true;
  if (current && !firstViewSent && viewMayGo()) sendView(current, current.referrer);
}

/**
 * Accept. A Swiss visitor was already measured: the choice is stored. Anyone else: GTM loads now, then
 * the landing page_view is replayed with its own URL (with its `utm_*`) and the original referrer, so
 * the visit keeps its source, then the page on show now.
 */
export function acceptAnalytics() {
  storeChoice('granted');
  setBannerOpen(false);
  if (!ANALYTICS_ON) return;
  const wasRunning = started();
  window.__lacusStartAnalytics?.();
  if (wasRunning) {
    if (current && !firstViewSent) sendView(current, current.referrer);
    return;
  }
  const landingReferrer = sanitizeUrl(window.__lacusLanding?.referrer ?? '');
  if (firstView && current && firstView !== current) {
    sendView(firstView, landingReferrer);
    sendView(current, firstView.location);
  } else if (current) {
    sendView(current, landingReferrer);
  }
}

/**
 * Decline. Where the tag already runs, an update to "denied" would still send cookieless pings, so the
 * page switches the tag off, deletes the GA cookies and reloads; after the reload nothing loads.
 */
export function declineAnalytics() {
  storeChoice('denied');
  setBannerOpen(false);
  if (!ANALYTICS_ON || !started()) return;
  window.gtag?.('consent', 'update', { analytics_storage: 'denied' });
  const names = document.cookie
    .split(';')
    .map((part) => part.split('=')[0].trim())
    .filter((name) => name === '_ga' || name.startsWith('_ga_'));
  for (const name of names) {
    // `_ga_<ID>` belongs to the measurement ID G-<ID>.
    if (name.startsWith('_ga_')) (window as unknown as Record<string, boolean>)[`ga-disable-G-${name.slice(4)}`] = true;
    const expired = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    document.cookie = expired;
    const host = location.hostname;
    document.cookie = `${expired}; domain=${host}`;
    document.cookie = `${expired}; domain=.${host.split('.').slice(-2).join('.')}`;
  }
  location.reload();
}

// ---- Set-up ------------------------------------------------------------------------------------

if (ANALYTICS_ON) {
  // `?lacus_internal=1` marks this browser as the owner's (traffic_type = internal, removed by GA4's
  // Internal traffic filter); `?lacus_internal=0` unmarks it. The parameter itself is never sent.
  const flag = new URLSearchParams(location.search).get('lacus_internal');
  try {
    if (flag === '1') localStorage.setItem(INTERNAL_KEY, '1');
    if (flag === '0') localStorage.removeItem(INTERNAL_KEY);
  } catch {
    // ignore
  }
  // A page restored from the back-forward cache is a new view; React does not render again.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && current) pageView(current.identity, current.context, true);
  });
}

// ---- Attributes GTM reads (no app code sends these events) -------------------------------------

/**
 * Marks an item whose exposure counts (`view_content`, GTM's `EV - data-track-view`: 50 % visible
 * for 1 s, once per item per page). Empty while analytics is off, so the page is exactly as before.
 */
export function viewAttrs(item: {
  content_type: EventMap['view_content']['content_type'];
  ui_location: string;
  content_id?: string;
  lake_id?: string;
  result_position?: number;
}): Record<string, string> {
  if (!ANALYTICS_ON) return {};
  const attrs: Record<string, string> = { 'data-track-view': item.content_type, 'data-ui-location': item.ui_location };
  if (item.content_id) attrs['data-content-id'] = item.content_id;
  if (item.lake_id) attrs['data-lake-id'] = item.lake_id;
  if (item.result_position !== undefined) attrs['data-result-position'] = String(item.result_position);
  return attrs;
}

/**
 * An outbound link for GTM's `LC - outbound links` (`click_external_link`): its kind. `none` keeps a
 * link out of it (map and photo credits); `event` marks a link that sends its own event (Buy ticket,
 * water taxi contacts, store badges), so it is not counted twice.
 */
export function linkAttrs(kind: NonNullable<EventMap['click_external_link']['link_type']> | 'none' | 'event'): Record<string, string> {
  if (!ANALYTICS_ON) return {};
  return kind === 'none' || kind === 'event' ? { 'data-track': kind } : { 'data-link-type': kind };
}
