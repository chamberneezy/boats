// The shared analytics vectors (pipeline/tests/fixtures/analytics-vectors.json), the same pattern as
// the shop-link vectors: web, iOS and Android test their own event code against this one file, so a
// name, a parameter or a value list cannot differ between them. Built from src/analytics/events.ts by
// `npm run build:gtm`; regenerate only when events.ts changes on purpose, then hand the file to the apps.
import {
  CONSENT_REGIMES,
  EVENTS,
  PAGE_CONTEXT,
  PARAMS,
  USER_PROPERTIES,
  departureDayBucketAt,
  exactTripTime,
  linkDomain,
  searchLatencyBucket,
  timetableAgeBucket,
  tripKurs,
  type EventName,
  type EventSpec,
  type ParamDef,
} from '../src/analytics/events.ts';

type Use = { required: boolean; def?: ParamDef };

function describe(name: string, use: Use) {
  const def = use.def ?? (PARAMS as Record<string, ParamDef>)[name];
  return {
    required: use.required,
    kind: def.kind,
    ...(def.values ? { values: [...def.values] } : {}),
    ...(def.pattern ? { pattern: def.pattern } : {}),
  };
}

const describeAll = (params: Record<string, Use>) => Object.fromEntries(Object.entries(params).map(([key, use]) => [key, describe(key, use)]));

/** App screens: `screen_name` (= `page_type`) and the stable `screen_class` (plan, "App screen_view"). */
export const SCREENS = [
  { screen_name: 'home', screen_class: 'HomeScreen' },
  { screen_name: 'search', screen_class: 'SearchScreen', note: 'form open' },
  { screen_name: 'results', screen_class: 'SearchScreen', note: 'after a search, form folded' },
  { screen_name: 'trip', screen_class: 'TripScreen' },
  { screen_name: 'departures', screen_class: 'DeparturesScreen' },
  { screen_name: 'saved_trips', screen_class: 'SavedTripsScreen' },
  { screen_name: 'ticket', screen_class: 'TicketScreen' },
  { screen_name: 'map', screen_class: 'MapScreen' },
  { screen_name: 'cruises', screen_class: 'CruisesScreen' },
  { screen_name: 'cruise', screen_class: 'CruiseScreen' },
  { screen_name: 'water_taxis', screen_class: 'WaterTaxisScreen' },
  { screen_name: 'notice', screen_class: 'NoticeScreen' },
  { screen_name: 'pier_map', screen_class: 'PierMapScreen' },
  { screen_name: 'settings', screen_class: 'SettingsScreen' },
  { screen_name: 'about', screen_class: 'AboutScreen' },
  { screen_name: 'about', screen_class: 'PhotoCreditsScreen', note: 'the photo credits list counts as about' },
];

// Instants around Swiss midnight and both daylight-saving changes (UTC ISO -> Unix seconds).
const at = (iso: string) => Date.parse(iso) / 1000;
const DAY_CASES: { travel_date: string; now_utc: string }[] = [
  { travel_date: '2026-12-29', now_utc: '2026-12-29T22:59:59Z' }, // 23:59:59 Swiss, winter
  { travel_date: '2026-12-29', now_utc: '2026-12-29T23:00:00Z' }, // 00:00 Swiss, the next day
  { travel_date: '2026-12-30', now_utc: '2026-12-29T23:00:00Z' },
  { travel_date: '2026-12-31', now_utc: '2026-12-29T23:00:00Z' },
  { travel_date: '2027-01-06', now_utc: '2026-12-29T23:00:00Z' },
  { travel_date: '2027-01-07', now_utc: '2026-12-29T23:00:00Z' },
  { travel_date: '2027-03-28', now_utc: '2027-03-27T22:59:59Z' }, // the night clocks go forward
  { travel_date: '2027-03-28', now_utc: '2027-03-27T23:00:00Z' },
  { travel_date: '2027-03-28', now_utc: '2027-03-28T21:59:59Z' }, // 23:59:59 summer time
  { travel_date: '2027-03-28', now_utc: '2027-03-28T22:00:00Z' },
  { travel_date: '2027-10-31', now_utc: '2027-10-30T21:59:59Z' }, // the night clocks go back
  { travel_date: '2027-10-31', now_utc: '2027-10-30T22:00:00Z' },
  { travel_date: '2027-10-31', now_utc: '2027-10-31T22:59:59Z' }, // 23:59:59 winter time again
  { travel_date: '2027-10-31', now_utc: '2027-10-31T23:00:00Z' },
];

export function buildVectors() {
  const events = Object.fromEntries(
    (Object.keys(EVENTS) as EventName[]).map((name) => {
      const spec: EventSpec = EVENTS[name];
      const base = { platforms: [...spec.platforms], key_event: spec.keyEvent };
      return [name, 'variants' in spec ? { ...base, variants: Object.fromEntries(Object.entries(spec.variants).map(([type, params]) => [type, describeAll(params)])) } : { ...base, params: describeAll(spec.params) }];
    }),
  );
  return {
    note: 'Built from src/analytics/events.ts by `npm run build:gtm`. Do not edit by hand. Flags are the strings "true"/"false"; a parameter that does not apply is left out, never sent empty.',
    events,
    page_context: { ...describeAll(PAGE_CONTEXT), consent_regime_apps: 'app_opt_out', consent_regimes: [...CONSENT_REGIMES] },
    user_properties: Object.fromEntries(Object.entries(USER_PROPERTIES).map(([name, prop]) => [name, { platforms: [...prop.platforms], values: [...(prop.def.values ?? [])], registered: prop.registered }])),
    screens: SCREENS,
    cases: {
      departure_day_bucket: DAY_CASES.map((c) => ({ ...c, now_epoch_seconds: at(c.now_utc), expected: departureDayBucketAt(c.travel_date, at(c.now_utc)) })),
      search_latency_bucket: [0, 99, 100, 299, 300, 999, 1000, 2999, 3000, 12000].map((ms) => ({ ms, expected: searchLatencyBucket(ms) })),
      timetable_age_bucket: [0, 5.99, 6, 11.99, 12, 23.99, 24, 100].map((hours) => ({ age_ms: Math.round(hours * 3_600_000), expected: timetableAgeBucket(Math.round(hours * 3_600_000)) })),
      link_domain: [
        'https://webshop.lakelucerne.ch/en/routing?fromStation=didok--Luzern--8508459&date=2026-12-29&time=10:00',
        'https://www.cgn.ch/fr/trip/search/result/?departure_date=2026-12-29',
        'https://wa.me/41791234567',
        'https://www.bsb.de/de/fahrplan',
      ].map((url) => ({ url, expected: linkDomain(url) })),
      search_term: [{ from_pier_id: '8508450', to_pier_id: '8508462', expected: '8508450-8508462' }],
      // The first boat's departure (Unix seconds) -> departure_date + departure_time, Swiss time.
      exact_trip_time: ['2026-12-29T22:59:00Z', '2026-12-29T23:05:00Z', '2027-03-28T00:59:00Z', '2027-03-28T01:00:00Z', '2027-07-01T10:30:00Z', '2027-10-31T00:30:00Z', '2027-10-31T01:30:00Z'].map((iso) => ({
        departure_epoch_seconds: at(iso),
        expected: exactTripTime(at(iso)),
      })),
      // Every boat's Kurs as the timetable gives it (null/"" = none) -> trip_kurs; null expected = leave the parameter out.
      trip_kurs: [['000029'], ['232', '233'], ['000231', '000232', '000233'], ['29', ''], ['29', null], ['BAT'], [], ['1', '2', '3', '4']].map((kurs) => ({
        kurs,
        expected: tripKurs(kurs) ?? null,
      })),
    },
  };
}
