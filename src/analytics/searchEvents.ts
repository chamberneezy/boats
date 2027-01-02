// The journey events of the search and trip pages, built in one place so SearchPage, TripPage and
// the cards only say what happened: `search`, `select_content` (trip), `load_more_results`,
// `click_ticket_shop`. The trip events name the exact sailing (date, time, Kurs; owner, 2026-12-31).
import { lastDataSource, type DataSource } from '../dataSourceMonitor';
import type { BoatConnection } from '../types';
import { getWaterTaxis, waterTaxisFor } from '../waterTaxis';
import { zurichParts } from '../timetable/zurich';
import { extractKurs } from '../utils/vesselResolver';
import {
  departureDayBucketAt,
  departureDayBucketOf,
  exactTripTime,
  linkDomain,
  OPERATOR_BY_LAKE,
  pairId,
  searchLatencyBucket,
  tripKurs,
  timetableAgeBucket,
  UI_LOCATIONS,
  type EventMap,
  type TimetableTier,
  type UiLocation,
  type WaterTaxiPlacement,
} from './events';
import { ANALYTICS_ON, currentPageType, track } from './track';
import shopLinks from '../data/shopLinks.json';

const TIERS: Record<DataSource, TimetableTier> = {
  package: 'package',
  'cache-fresh': 'fresh_cache',
  live: 'live',
  'cache-stale': 'stale_cache',
  'bundled-fallback': 'bundled',
  none: 'none',
};

const nowSeconds = () => Date.now() / 1000;
const departureOf = (entry: BoatConnection) => entry.boatSections[0]?.departure.departureTimestamp ?? entry.connection.from.departureTimestamp;
const changesOf = (entry: BoatConnection) => Math.max(0, entry.boatSections.length - 1);

/** `departure_date`, `departure_time` and `trip_kurs`: which sailing this is. */
export function exactTripOf(entry: BoatConnection, departure: number) {
  return { ...exactTripTime(departure), trip_kurs: tripKurs(entry.boatSections.map((section) => (section.journey ? extractKurs(section.journey.name) : null))) };
}

/** What started a search: the rider in the form, or arriving at a results address. */
export interface SearchIntent {
  method: EventMap['search']['input_method'];
  uiLocation: UiLocation;
  at: number;
}

export const isUiLocation = (value: unknown): value is UiLocation => typeof value === 'string' && (UI_LOCATIONS as readonly string[]).includes(value);

/**
 * A search that starts from the address itself: a link from another page (router state
 * `ui_location`, else the page it came from), or a deep link (the first page of the visit).
 */
export function arrivalIntent(state: unknown, locationKey: string): SearchIntent {
  const fromState = (state as { ui_location?: unknown } | null)?.ui_location;
  const previous = currentPageType();
  const uiLocation: UiLocation = isUiLocation(fromState) ? fromState : locationKey === 'default' || !previous ? 'deep_link' : previous;
  return { method: 'auto', uiLocation, at: performance.now() };
}

export interface SearchDone {
  lakeId: string;
  from: string;
  to: string;
  date: string;
  intent: SearchIntent;
  results?: BoatConnection[];
  error?: 'timeout' | 'generic';
}

/** `search`, once the answer is drawn (the latency runs from the rider's intent to the results on screen). */
export function trackSearch(done: SearchDone): void {
  if (!ANALYTICS_ON) return;
  requestAnimationFrame(() => {
    const { lakeId, from, to, date, intent, results, error } = done;
    const latency = Math.max(0, Math.round(performance.now() - intent.at));
    const first = results?.[0];
    const firstDeparture = first ? departureOf(first) : null;
    const outcome: EventMap['search']['search_outcome'] = error
      ? error === 'timeout'
        ? 'error_timeout'
        : 'error_other'
      : !results?.length
        ? 'no_results'
        : firstDeparture !== null && zurichParts(firstDeparture).date !== date
          ? 'results_next_day'
          : 'results';
    const hasTaxi = !error && waterTaxisFor(getWaterTaxis(), lakeId, from, to, date).length > 0;
    const placement: WaterTaxiPlacement = !hasTaxi
      ? 'none'
      : outcome === 'no_results'
        ? 'results_empty'
        : outcome === 'results_next_day'
          ? 'results_first'
          : 'results_inline';
    const source = error ? undefined : lastDataSource(from, to);
    const tier: TimetableTier = error ? 'none' : source ? TIERS[source.source] : 'none';
    const cacheAge = source?.cachedAt && (tier === 'fresh_cache' || tier === 'stale_cache') ? Date.now() - Date.parse(source.cachedAt) : NaN;
    track('search', {
      lake_id: lakeId,
      from_pier_id: from,
      to_pier_id: to,
      search_term: pairId(from, to),
      departure_day_bucket: departureDayBucketAt(date, nowSeconds()),
      ui_location: intent.uiLocation,
      input_method: intent.method,
      search_outcome: outcome,
      result_count: results?.length ?? 0,
      change_count: first ? changesOf(first) : undefined,
      water_taxi_placement: placement,
      timetable_tier: tier,
      timetable_age_bucket: Number.isFinite(cacheAge) ? timetableAgeBucket(cacheAge) : undefined,
      search_latency_ms: latency,
      search_latency_bucket: searchLatencyBucket(latency),
    });
  });
}

/** `select_content` (trip): a result card opened. `position` is 1-based. */
export function trackTripOpened(lakeId: string, from: string, to: string, entry: BoatConnection, position: number): void {
  const departure = departureOf(entry);
  if (departure === null) return;
  track('select_content', {
    content_type: 'trip',
    content_id: pairId(from, to),
    lake_id: lakeId,
    from_pier_id: from,
    to_pier_id: to,
    result_position: position,
    change_count: changesOf(entry),
    departure_day_bucket: departureDayBucketOf(departure, nowSeconds()),
    ...exactTripOf(entry, departure),
    operator_id: OPERATOR_BY_LAKE[lakeId],
    ui_location: 'results',
  });
}

export function trackLoadMore(lakeId: string, from: string, to: string, shown: number): void {
  track('load_more_results', { lake_id: lakeId, from_pier_id: from, to_pier_id: to, shown_result_count: shown });
}

const SHOP_KIND = (shopLinks as { lakes: Record<string, { kind: string }> }).lakes;

/** `click_ticket_shop`: Buy ticket followed. Only the shop's host is sent, never its address. */
export function trackTicketShop(lakeId: string, entry: BoatConnection, url: string): void {
  const firstSection = entry.boatSections[0];
  const lastSection = entry.boatSections[entry.boatSections.length - 1];
  const departure = departureOf(entry);
  const domain = linkDomain(url);
  if (!firstSection || !lastSection || departure === null || !domain) return;
  track('click_ticket_shop', {
    lake_id: lakeId,
    from_pier_id: firstSection.departure.station.id,
    to_pier_id: lastSection.arrival.station.id,
    operator_id: OPERATOR_BY_LAKE[lakeId],
    link_domain: domain,
    shop_link_type: SHOP_KIND[lakeId]?.kind === 'search' ? 'trip_link' : 'generic_page',
    change_count: changesOf(entry),
    departure_day_bucket: departureDayBucketOf(departure, nowSeconds()),
    ...exactTripOf(entry, departure),
    ui_location: 'trip',
  });
}
