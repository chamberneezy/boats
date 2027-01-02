// The measurement contract (GA4 measurement plan, 2026-12-27): every event name, every parameter,
// every value a parameter may take, and which platform sends what. Web, iOS and Android follow this
// one file, like `src/timetable/types.ts`: the web's `track()` (./track.ts) accepts only what is
// declared here, `npm run test:analytics` keeps the GTM container (analytics/gtm/container.json) and
// the shared vectors (pipeline/tests/fixtures/analytics-vectors.json) in step with it, and the apps
// port their typed wrappers from those vectors.
//
// Rules (the plan's naming section): events are `verb_object` (a rider's action) or `object_state`
// (a signal the rider did not cause); parameters are snake_case with one meaning per name; values
// are closed lists, ids, numbers or hosts, never free text, never a time finer than a Swiss day.
// Names are final once live: a rename is a new name sent beside the old one for a full cycle.
//
// Pure data and types: no DOM, no import.meta, so Node's own type stripping can read it in tests.
import { zurichParts } from '../timetable/zurich.ts';

// ---- Value lists -------------------------------------------------------------------------------

export const LANGUAGES = ['en', 'de', 'fr', 'it', 'gsw', 'ar', 'ja', 'zh', 'hi'] as const;

/** One list for web pages and app screens: a singular word for one item, a plural for a list. */
export const WEB_PAGE_TYPES = ['home', 'lakes', 'lake', 'search', 'results', 'trip', 'pier', 'route', 'planner', 'timetables', 'help', 'about', 'legal', 'privacy'] as const;
export const APP_PAGE_TYPES = [
  'home',
  'search',
  'results',
  'trip',
  'departures',
  'saved_trips',
  'ticket',
  'map',
  'cruises',
  'cruise',
  'water_taxis',
  'notice',
  'pier_map',
  'settings',
  'about',
] as const;
export const PAGE_TYPES = [...new Set([...WEB_PAGE_TYPES, ...APP_PAGE_TYPES])] as unknown as readonly (
  | (typeof WEB_PAGE_TYPES)[number]
  | (typeof APP_PAGE_TYPES)[number]
)[];
export type PageType = (typeof PAGE_TYPES)[number];

/** `screen_class` for each app screen: a stable PascalCase name, never the code's type name. */
export const SCREEN_CLASSES = [
  'HomeScreen',
  'SearchScreen',
  'TripScreen',
  'DeparturesScreen',
  'SavedTripsScreen',
  'TicketScreen',
  'MapScreen',
  'CruisesScreen',
  'CruiseScreen',
  'WaterTaxisScreen',
  'NoticeScreen',
  'PierMapScreen',
  'SettingsScreen',
  'AboutScreen',
  'PhotoCreditsScreen',
] as const;

/** Where in Lacus an action was taken: a whole page or screen, a part of one, or a start from outside. */
export const UI_COMPONENTS = [
  'search_form',
  'search_summary',
  'menu',
  'header',
  'footer',
  'lake_picker',
  'lake_map',
  'cruise_teaser',
  'results_empty',
  'results_first',
  'results_inline',
] as const;
export const UI_OUTSIDE = ['deep_link', 'reminder', 'widget', 'onboarding'] as const;
export const UI_LOCATIONS = [...PAGE_TYPES, ...UI_COMPONENTS, ...UI_OUTSIDE] as readonly (PageType | (typeof UI_COMPONENTS)[number] | (typeof UI_OUTSIDE)[number])[];
export type UiLocation = (typeof UI_LOCATIONS)[number];

export const CONSENT_REGIMES = ['web_opt_out', 'web_opt_in', 'app_opt_out'] as const;
export type ConsentRegime = (typeof CONSENT_REGIMES)[number];

/** Travel day against today, in Swiss time. Never finer: with a pier id it would say where a rider stands. */
export const DEPARTURE_DAY_BUCKETS = ['past', 'today', 'tomorrow', '2_7d', '8d_plus'] as const;
export type DepartureDayBucket = (typeof DEPARTURE_DAY_BUCKETS)[number];

export const TIMETABLE_TIERS = ['package', 'fresh_cache', 'live', 'stale_cache', 'bundled', 'none'] as const;
export type TimetableTier = (typeof TIMETABLE_TIERS)[number];
export const TIMETABLE_AGE_BUCKETS = ['lt_6h', '6_12h', '12_24h', '24h_plus'] as const;
export type TimetableAgeBucket = (typeof TIMETABLE_AGE_BUCKETS)[number];
export const SEARCH_LATENCY_BUCKETS = ['lt_100ms', '100_300ms', '300_1000ms', '1000_3000ms', '3000ms_plus'] as const;
export type SearchLatencyBucket = (typeof SEARCH_LATENCY_BUCKETS)[number];

export const SEARCH_OUTCOMES = ['results', 'results_next_day', 'no_results', 'error_timeout', 'error_other'] as const;
export const SEARCH_INPUT_METHODS = ['auto', 'button', 'swap', 'refresh'] as const;
export const PIER_INPUT_METHODS = ['tap', 'enter', 'exact_name', 'two_tap'] as const;
export const WATER_TAXI_PLACEMENTS = ['none', 'results_inline', 'results_first', 'results_empty'] as const;
export type WaterTaxiPlacement = (typeof WATER_TAXI_PLACEMENTS)[number];

export const CONTENT_TYPES = ['trip', 'lake', 'cruise', 'notice', 'water_taxi', 'route', 'faq', 'app', 'ticket'] as const;

/**
 * Operators by their short code, lowercase. The last six have no short code of their own; these
 * names are proposals (plan: "get theirs in src/analytics/events.ts before Phase 1").
 */
export const OPERATOR_IDS = [
  'bls',
  'bsb',
  'bsg',
  'cgn',
  'lnm',
  'sbs',
  'sgv',
  'sgz',
  'snl',
  'urh',
  'zsg',
  'mouettes_genevoises',
  'faehre_horgen_meilen',
  'faehre_beckenried_gersau',
  'solarfaehre_reichenau',
  'faehre_konstanz_meersburg',
  'vorarlberg_lines',
] as const;
export type OperatorId = (typeof OPERATOR_IDS)[number];

/** The themes of `THEMES` in src/home/cruises.ts, matched on the operator's title, else `none`. */
export const CRUISE_THEMES = ['moon', 'fireworks', 'halloween', 'christmas', 'raclette', 'mussels', 'fondue', 'beer', 'brunch', 'dinner', 'none'] as const;
export type CruiseTheme = (typeof CRUISE_THEMES)[number];

/** Regions for GTM's `LT - lake_region by lake_id` (the plan's seven; the directory leaves Lucerne, Geneva and Zurich without one). */
export const LAKE_REGIONS = ['central_switzerland', 'lake_geneva_region', 'zurich_region', 'bernese_oberland', 'jura_three_lakes', 'eastern_switzerland', 'ticino'] as const;
export const LAKE_REGION_BY_LAKE: Record<string, (typeof LAKE_REGIONS)[number]> = {
  'lake-lucerne': 'central_switzerland',
  'lake-zug': 'central_switzerland',
  'lake-geneva': 'lake_geneva_region',
  'lake-zurich': 'zurich_region',
  'lake-thun': 'bernese_oberland',
  'lake-brienz': 'bernese_oberland',
  'lake-neuchatel': 'jura_three_lakes',
  'lake-biel': 'jura_three_lakes',
  'lake-murten': 'jura_three_lakes',
  'lake-constance': 'eastern_switzerland',
  'lake-lugano': 'ticino',
  'lake-maggiore': 'ticino',
};

/** Closed lists the plan leaves to this file (proposals for the owner's review). */
export const CTA_IDS = [
  'search_trips_from_pier',
  'search_this_trip',
  'guide_search',
  'home_explore',
  'home_lake',
  'planner_guide',
  'planner_search',
  'nav_home',
  'nav_search',
  'nav_lakes',
  'nav_planner',
  'nav_timetables',
  'nav_help',
  'nav_about',
  'nav_legal',
  'nav_privacy',
] as const;
export const REDIRECT_REASONS = ['unknown_path', 'unknown_lake', 'unknown_pier', 'unknown_route', 'invalid_trip'] as const;
export const WIDGET_SIZES = ['small', 'medium', 'large', 'lock_circular', 'lock_rectangular', 'lock_inline'] as const;

// ---- Parameter definitions ---------------------------------------------------------------------

export type ParamKind = 'enum' | 'format' | 'int' | 'number';
export interface ParamDef<T = unknown> {
  readonly kind: ParamKind;
  readonly values?: readonly string[];
  readonly pattern?: string;
  /** Type carrier only; never set. */
  readonly _type?: T;
}

const oneOf = <const V extends readonly string[]>(values: V): ParamDef<V[number]> => ({ kind: 'enum', values });
const format = <T extends string = string>(pattern: string): ParamDef<T> => ({ kind: 'format', pattern });
const INT: ParamDef<number> = { kind: 'int' };
const NUMBER: ParamDef<number> = { kind: 'number' };
const FLAG = oneOf(['true', 'false']);

// A lake id is checked by its pattern (in development and by the tests), typed as a plain string
// because the app's lake ids are strings everywhere.
const LAKE_ID = format('^lake-[a-z]+$');
const PIER_ID = format('^[0-9]{7}$');
const URL_FORMAT = format('^https?://[^\\s]+$');

/** Every parameter Lacus sends, one meaning per name, on every event and platform. */
export const PARAMS = {
  // Page context (the web's `page.*`, the apps' default event parameters)
  page_type: oneOf(PAGE_TYPES),
  content_group: oneOf(PAGE_TYPES),
  content_language: oneOf(LANGUAGES),
  consent_regime: oneOf(CONSENT_REGIMES),
  has_active_notice: FLAG,
  traffic_type: oneOf(['internal']),
  page_location: URL_FORMAT,
  page_referrer: URL_FORMAT,
  page_title: format('^[^\\n]{1,300}$'),
  screen_name: oneOf(APP_PAGE_TYPES),
  screen_class: oneOf(SCREEN_CLASSES),
  // Ids
  lake_id: LAKE_ID,
  pier_id: PIER_ID,
  from_pier_id: PIER_ID,
  to_pier_id: PIER_ID,
  notice_id: format('^[a-z0-9-]{1,100}$'),
  water_taxi_id: format('^[a-z0-9-]{1,100}$'),
  faq_id: format('^[a-z0-9_]{1,40}$'),
  operator_id: oneOf(OPERATOR_IDS),
  cta_id: oneOf(CTA_IDS),
  content_id: format('^[a-z0-9_-]{1,100}$'),
  search_term: format<`${string}-${string}`>('^[0-9]{7}-[0-9]{7}$'),
  link_domain: format('^[a-z0-9.-]{1,100}$'),
  // The exact trip (owner, 2026-12-31: outbound clicks must say which boat): the first boat's
  // departure in Swiss time, and every boat's Kurs in order ("232+233"), leading zeros dropped.
  departure_date: format('^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  departure_time: format('^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  trip_kurs: format('^[0-9]{1,6}(\\+[0-9]{1,6}){0,2}$'),
  // Kinds and states
  requested_page_type: oneOf(PAGE_TYPES),
  content_type: oneOf(CONTENT_TYPES),
  trip_type: oneOf(['scheduled', 'cruise']),
  error_type: oneOf(['package', 'directory', 'notice', 'relief']),
  intro_type: oneOf(['full', 'short']),
  link_type: oneOf(['notice_source', 'guide', 'info_page']),
  shop_link_type: oneOf(['trip_link', 'generic_page']),
  trip_status: oneOf(['found', 'missing', 'pending']),
  filter_name: oneOf(['season', 'length']),
  filter_value: oneOf(['summer', 'winter', 'any', 'short', 'medium', 'long']),
  setting_name: oneOf(['appearance', 'home_lake', 'reminder']),
  setting_value: oneOf(['light', 'dark', 'system', 'on', 'off']),
  store_name: oneOf(['app_store', 'google_play']),
  vital_name: oneOf(['lcp', 'inp', 'cls']),
  vital_rating: oneOf(['good', 'needs_improvement', 'poor']),
  // Counts, places, numbers
  result_count: INT,
  shown_result_count: INT,
  filtered_route_count: INT,
  change_count: INT,
  boat_count: INT,
  result_position: INT,
  search_latency_ms: INT,
  tutorial_step: INT,
  vital_score: NUMBER,
  percent_scrolled: INT,
  time_on_page_ms: INT,
  // Ranges
  departure_day_bucket: oneOf(DEPARTURE_DAY_BUCKETS),
  timetable_age_bucket: oneOf(TIMETABLE_AGE_BUCKETS),
  search_latency_bucket: oneOf(SEARCH_LATENCY_BUCKETS),
  // Outcomes and methods
  search_outcome: oneOf(SEARCH_OUTCOMES),
  reminder_outcome: oneOf(['opened', 'trip_gone']),
  calendar_outcome: oneOf(['added', 'cancelled', 'no_access']),
  input_method: oneOf([...SEARCH_INPUT_METHODS, ...PIER_INPUT_METHODS]),
  contact_method: oneOf(['phone', 'whatsapp', 'online_booking', 'operator_page']),
  method: oneOf(['system_sheet']),
  // Flags
  is_skipped: FLAG,
  is_exact_alarm: FLAG,
  has_ticket: FLAG,
  // Other closed lists
  pier_role: oneOf(['from', 'to']),
  ui_location: oneOf(UI_LOCATIONS),
  water_taxi_placement: oneOf(WATER_TAXI_PLACEMENTS),
  timetable_tier: oneOf(TIMETABLE_TIERS),
  cruise_theme: oneOf(CRUISE_THEMES),
  prompt_id: oneOf(['notification_permission', 'home_lake']),
  prompt_response: oneOf(['granted', 'denied', 'accepted', 'dismissed']),
  redirect_reason: oneOf(REDIRECT_REASONS),
  widget_size: oneOf(WIDGET_SIZES),
  from_language: oneOf(LANGUAGES),
  to_language: oneOf(LANGUAGES),
} as const satisfies Record<string, ParamDef>;
export type ParamName = keyof typeof PARAMS;

/** User properties (apps; the web sets only `language_setting`). Names up to 24, values up to 36 characters. */
export const USER_PROPERTIES = {
  language_setting: { platforms: ['web', 'ios', 'android'], def: oneOf([...LANGUAGES, 'system']), registered: true },
  notification_permission: { platforms: ['ios', 'android'], def: oneOf(['granted', 'denied', 'not_asked']), registered: true },
  has_saved_trips: { platforms: ['ios', 'android'], def: FLAG, registered: true },
  appearance_setting: { platforms: ['ios', 'android'], def: oneOf(['light', 'dark', 'system']), registered: false },
  reminder_setting: { platforms: ['ios', 'android'], def: oneOf(['on', 'off']), registered: false },
  text_size_bucket: { platforms: ['ios', 'android'], def: oneOf(['lt_100pct', '100_130pct', '130_200pct', '200pct_plus']), registered: false },
  build_type: { platforms: ['ios', 'android'], def: oneOf(['debug', 'beta', 'release']), registered: false },
} as const;

// ---- Events ------------------------------------------------------------------------------------

type Use = { readonly required: boolean; readonly def?: ParamDef };
const R = { required: true } as const;
const O = { required: false } as const;
/** Required, with a narrower list than the parameter's own for this event. */
const r = <T,>(def: ParamDef<T>) => ({ required: true as const, def });

export type Platform = 'web' | 'ios' | 'android';
const ALL: readonly Platform[] = ['web', 'ios', 'android'];
const WEB: readonly Platform[] = ['web'];
const APPS: readonly Platform[] = ['ios', 'android'];

/**
 * Who sends it on the web: `app` = the page's own `track()`, `gtm` = a GTM trigger with no app code
 * (scroll depth, element visibility, outbound link clicks; the app only sets data attributes).
 * The apps send everything from code.
 */
export type WebSender = 'app' | 'gtm';

interface EventSpecBase {
  readonly platforms: readonly Platform[];
  readonly webSender?: WebSender;
  /** Key event in GA4; `when_stores_open` = marked only once STORE_URLS is filled. */
  readonly keyEvent: boolean | 'when_stores_open';
  /** `page`: the parameters travel in the web's `page.*` namespace (views only). */
  readonly namespace?: 'page';
}
interface PlainSpec extends EventSpecBase {
  readonly params: Readonly<Record<string, Use>>;
}
interface VariantSpec extends EventSpecBase {
  /** One parameter set per `content_type`. */
  readonly variants: Readonly<Record<string, Readonly<Record<string, Use>>>>;
}
export type EventSpec = PlainSpec | VariantSpec;

const TRIP_PAIR = { lake_id: R, from_pier_id: R, to_pier_id: R } as const;
/** Which sailing: with the pair and `change_count` this names one trip. `trip_kurs` is left out when a boat has no Kurs. */
const EXACT_TRIP = { departure_date: R, departure_time: R, trip_kurs: O } as const;

export const EVENTS = {
  // Views
  page_view: {
    platforms: WEB,
    webSender: 'app',
    keyEvent: false,
    namespace: 'page',
    params: {
      page_location: R,
      page_referrer: O,
      page_title: R,
      lake_id: O,
      pier_id: O,
      from_pier_id: O,
      to_pier_id: O,
      departure_day_bucket: O,
      departure_date: O,
      departure_time: O,
      trip_kurs: O,
      trip_status: O,
    },
  },
  screen_view: {
    platforms: APPS,
    keyEvent: false,
    params: { screen_name: R, screen_class: R, lake_id: O, from_pier_id: O, to_pier_id: O, operator_id: O, departure_date: O, departure_time: O, trip_kurs: O },
  },

  // On every platform
  search: {
    platforms: ALL,
    webSender: 'app',
    keyEvent: false,
    params: {
      ...TRIP_PAIR,
      search_term: R,
      departure_day_bucket: R,
      ui_location: R,
      input_method: r(oneOf(SEARCH_INPUT_METHODS)),
      search_outcome: R,
      result_count: R,
      change_count: O,
      water_taxi_placement: R,
      timetable_tier: O,
      timetable_age_bucket: O,
      search_latency_ms: O,
      search_latency_bucket: O,
    },
  },
  select_pier: {
    platforms: ALL,
    webSender: 'app',
    keyEvent: false,
    params: {
      lake_id: R,
      pier_id: R,
      pier_role: R,
      ui_location: r(oneOf(['search_form', 'map', 'menu'])),
      input_method: r(oneOf(PIER_INPUT_METHODS)),
    },
  },
  load_more_results: {
    platforms: ALL,
    webSender: 'app',
    keyEvent: false,
    params: { ...TRIP_PAIR, shown_result_count: R },
  },
  select_content: {
    platforms: ALL,
    webSender: 'app',
    keyEvent: false,
    variants: {
      trip: {
        content_id: R,
        ...TRIP_PAIR,
        result_position: O,
        change_count: R,
        departure_day_bucket: R,
        ...EXACT_TRIP,
        operator_id: O,
        ui_location: R,
      },
      lake: { content_id: R, lake_id: R, ui_location: R },
      cruise: { lake_id: R, operator_id: O, cruise_theme: R, departure_day_bucket: R, result_position: O, ui_location: R },
      notice: { content_id: R, notice_id: R, lake_id: R, ui_location: R },
      water_taxi: { content_id: R, lake_id: R, water_taxi_id: R, ui_location: R },
      // Web only
      route: { content_id: R, lake_id: R, from_pier_id: R, to_pier_id: R, result_position: O, ui_location: R },
      faq: { content_id: R, faq_id: R, result_position: O, ui_location: R },
    },
  },
  click_ticket_shop: {
    platforms: ALL,
    webSender: 'app',
    keyEvent: true,
    params: {
      ...TRIP_PAIR,
      operator_id: O,
      link_domain: R,
      shop_link_type: R,
      change_count: R,
      departure_day_bucket: R,
      ...EXACT_TRIP,
      ui_location: R,
    },
  },
  click_water_taxi_contact: {
    platforms: ALL,
    webSender: 'app',
    keyEvent: true,
    params: { lake_id: R, water_taxi_id: R, contact_method: R, link_domain: O, ui_location: R },
  },
  change_language: {
    platforms: ALL,
    webSender: 'app',
    keyEvent: false,
    params: { from_language: R, to_language: R, ui_location: R },
  },
  click_external_link: {
    platforms: ALL,
    webSender: 'gtm',
    keyEvent: false,
    params: { link_domain: R, link_type: O, lake_id: O },
  },
  data_load_failed: {
    platforms: ALL,
    webSender: 'app',
    keyEvent: false,
    params: { error_type: R, lake_id: O, timetable_tier: O },
  },
  view_content: {
    platforms: ALL,
    webSender: 'gtm',
    keyEvent: false,
    variants: {
      trip: { content_id: R, lake_id: O, ui_location: R, result_position: R, time_on_page_ms: O },
      notice: { content_id: R, lake_id: O, ui_location: R, time_on_page_ms: O },
      water_taxi: { content_id: R, lake_id: O, ui_location: R, time_on_page_ms: O },
      cruise: { lake_id: O, ui_location: R, time_on_page_ms: O },
      app: { ui_location: R, time_on_page_ms: O },
    },
  },

  // Web only
  page_not_found: {
    platforms: WEB,
    webSender: 'app',
    keyEvent: false,
    params: { requested_page_type: O, redirect_reason: R },
  },
  select_link: {
    platforms: WEB,
    webSender: 'app',
    keyEvent: false,
    params: { cta_id: R, ui_location: R, lake_id: O, from_pier_id: O, to_pier_id: O },
  },
  open_menu: { platforms: WEB, webSender: 'app', keyEvent: false, params: {} },
  open_lake_map: { platforms: WEB, webSender: 'app', keyEvent: false, params: { lake_id: R } },
  open_pier_map: { platforms: WEB, webSender: 'app', keyEvent: false, params: { lake_id: R, pier_id: R } },
  select_filter: {
    platforms: WEB,
    webSender: 'app',
    keyEvent: false,
    params: { filter_name: R, filter_value: R, filtered_route_count: R },
  },
  click_app_store: {
    platforms: WEB,
    webSender: 'app',
    keyEvent: 'when_stores_open',
    params: { store_name: R, ui_location: R },
  },
  web_vital_measured: {
    platforms: WEB,
    webSender: 'app',
    keyEvent: false,
    params: { vital_name: R, vital_rating: R, vital_score: R },
  },
  scroll: { platforms: WEB, webSender: 'gtm', keyEvent: false, params: { percent_scrolled: R } },

  // Apps only
  reset_search: { platforms: APPS, keyEvent: false, params: { lake_id: R, ui_location: R } },
  click_cruise_booking: {
    platforms: APPS,
    keyEvent: true,
    params: { lake_id: R, operator_id: O, link_domain: R, cruise_theme: R, departure_day_bucket: R, ui_location: R },
  },
  save_trip: {
    platforms: APPS,
    keyEvent: true,
    params: { lake_id: R, trip_type: R, from_pier_id: R, to_pier_id: R, departure_day_bucket: R, ...EXACT_TRIP, change_count: O, ui_location: R },
  },
  unsave_trip: { platforms: APPS, keyEvent: false, params: { trip_type: R, lake_id: R, has_ticket: R, ui_location: R } },
  set_reminder: { platforms: APPS, keyEvent: false, params: { trip_type: R, lake_id: R, departure_day_bucket: R, is_exact_alarm: O } },
  respond_prompt: { platforms: APPS, keyEvent: false, params: { prompt_id: R, prompt_response: R } },
  open_from_reminder: { platforms: APPS, keyEvent: false, params: { trip_type: R, lake_id: R, reminder_outcome: R } },
  add_to_calendar: { platforms: APPS, keyEvent: false, params: { trip_type: R, lake_id: R, calendar_outcome: R } },
  attach_ticket: { platforms: APPS, keyEvent: false, params: { lake_id: R, ui_location: R } },
  detach_ticket: { platforms: ['android'], keyEvent: false, params: { lake_id: R, ui_location: R } },
  share: { platforms: ['ios'], keyEvent: false, params: { content_type: r(oneOf(['ticket'])), method: R } },
  select_boat: { platforms: APPS, keyEvent: false, params: { lake_id: R, boat_count: R, ui_location: R } },
  change_setting: { platforms: APPS, keyEvent: false, params: { setting_name: R, setting_value: O, ui_location: R } },
  tutorial_begin: { platforms: APPS, keyEvent: false, params: { ui_location: r(oneOf(['onboarding', 'settings'])) } },
  tutorial_complete: {
    platforms: APPS,
    keyEvent: false,
    params: { ui_location: r(oneOf(['onboarding', 'settings'])), is_skipped: R, tutorial_step: R },
  },
  intro_ended: { platforms: APPS, keyEvent: false, params: { intro_type: R, is_skipped: R } },
  open_from_widget: { platforms: APPS, keyEvent: false, params: { widget_size: R } },
} as const satisfies Record<string, EventSpec>;

export type EventName = keyof typeof EVENTS;

/**
 * The page context every web event carries (GTM's `ESV - enrichment`, from `page.*`) and every app
 * event carries as default event parameters (without `page_location`).
 */
export const PAGE_CONTEXT = {
  page_type: R,
  content_group: R,
  content_language: R,
  consent_regime: R,
  has_active_notice: O,
  traffic_type: O,
  page_location: O,
} as const satisfies Record<string, Use>;

/** What GTM adds to a web hit beyond the app's own push (counted against GA4's 25 parameters). */
export const GTM_ADDS = {
  everyEvent: ['lake_region', 'debug_mode'],
  timeOnPage: ['select_pier', 'select_content', 'view_content', 'click_ticket_shop', 'click_water_taxi_contact', 'click_app_store', 'click_external_link'],
  pageViewOnly: ['container_version'],
} as const;

/** Registered in GA4 (9 event-scoped dimensions, 1 metric). Everything else is read in BigQuery. */
export const REGISTERED_DIMENSIONS = ['lake_id', 'page_type', 'content_language', 'consent_regime', 'ui_location', 'from_pier_id', 'to_pier_id', 'search_outcome', 'result_position'] as const;
export const REGISTERED_METRICS = ['result_count'] as const;

/** Parameter names that would invite free input; never used (checked by the schema test). */
export const BANNED_PARAM_NAMES = ['query', 'text', 'term', 'email', 'name', 'lat', 'lon', 'user_id', 'phone', 'address'] as const;

/** Lake -> the operator a trip on it (and its Buy-ticket link) belongs to; Constance has several, so none. */
export const OPERATOR_BY_LAKE: Record<string, OperatorId | undefined> = {
  'lake-lucerne': 'sgv',
  'lake-zurich': 'zsg',
  'lake-geneva': 'cgn',
  'lake-lugano': 'snl',
  'lake-maggiore': 'snl',
  'lake-zug': 'sgz',
  'lake-thun': 'bls',
  'lake-brienz': 'bls',
  'lake-biel': 'bsg',
  'lake-neuchatel': 'lnm',
  'lake-murten': 'lnm',
};

// ---- Types derived from the definitions --------------------------------------------------------

type DefType<D> = D extends ParamDef<infer T> ? T : never;
type ParamType<K, U> = U extends { def: ParamDef<infer T> } ? T : K extends ParamName ? DefType<(typeof PARAMS)[K]> : never;
type Simplify<T> = { [K in keyof T]: T[K] } & {};
type ParamsOf<S> = Simplify<
  { -readonly [K in keyof S as S[K] extends { required: true } ? K : never]: ParamType<K, S[K]> } & {
    -readonly [K in keyof S as S[K] extends { required: true } ? never : K]?: ParamType<K, S[K]>;
  }
>;
type VariantsOf<V> = { [C in keyof V]: Simplify<{ content_type: C } & ParamsOf<V[C]>> }[keyof V];

/** Event name -> the parameters `track()` takes for it (page context is added by track.ts). */
export type EventMap = {
  [E in EventName]: (typeof EVENTS)[E] extends { variants: infer V } ? VariantsOf<V> : (typeof EVENTS)[E] extends { params: infer P } ? ParamsOf<P> : never;
};

export type PageContext = ParamsOf<typeof PAGE_CONTEXT>;
export type PageViewParams = EventMap['page_view'];

// ---- Helpers used by every platform's port (vectors in pipeline/tests/fixtures/analytics-vectors.json) ----

/** Every parameter name an event can carry (all variants together), in declaration order. */
export function eventParamNames(name: EventName): string[] {
  const spec: EventSpec = EVENTS[name];
  if ('variants' in spec) {
    const names = new Set<string>(['content_type']);
    for (const params of Object.values(spec.variants)) for (const key of Object.keys(params)) names.add(key);
    return [...names];
  }
  return Object.keys(spec.params);
}

const DAY_MS = 86_400_000;
/** `departure_day_bucket` from two Swiss calendar dates (YYYY-MM-DD): the travel day and today. */
export function departureDayBucket(travelDate: string, today: string): DepartureDayBucket {
  const days = Math.round((Date.parse(`${travelDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY_MS);
  if (days < 0) return 'past';
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days <= 7) return '2_7d';
  return '8d_plus';
}

/** The same at an instant: today is the Swiss calendar day of `nowEpochSeconds` (midnight and DST in Swiss time). */
export function departureDayBucketAt(travelDate: string, nowEpochSeconds: number): DepartureDayBucket {
  return departureDayBucket(travelDate, zurichParts(nowEpochSeconds).date);
}

/** The same for a departure given as a Unix timestamp (a trip card, a cruise). */
export function departureDayBucketOf(departureEpochSeconds: number, nowEpochSeconds: number): DepartureDayBucket {
  return departureDayBucket(zurichParts(departureEpochSeconds).date, zurichParts(nowEpochSeconds).date);
}

export function searchLatencyBucket(ms: number): SearchLatencyBucket {
  if (ms < 100) return 'lt_100ms';
  if (ms < 300) return '100_300ms';
  if (ms < 1000) return '300_1000ms';
  if (ms < 3000) return '1000_3000ms';
  return '3000ms_plus';
}

export function timetableAgeBucket(ageMs: number): TimetableAgeBucket {
  const hours = ageMs / 3_600_000;
  if (hours < 6) return 'lt_6h';
  if (hours < 12) return '6_12h';
  if (hours < 24) return '12_24h';
  return '24h_plus';
}

/** `link_domain`: the host only, lowercase, as GTM's URL variable over Click URL (host component) gives it; never a path or
 *  query (shop links carry pier tokens, dates and times; wa.me links a phone number). */
export function linkDomain(url: string): string | undefined {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host || undefined;
  } catch {
    return undefined;
  }
}

/** `departure_date` and `departure_time` of a trip: its first boat's departure, Swiss calendar day and clock. */
export function exactTripTime(departureEpochSeconds: number): { departure_date: string; departure_time: string } {
  const { date, time } = zurichParts(departureEpochSeconds);
  return { departure_date: date, departure_time: time };
}

/** `trip_kurs`: every boat's Kurs in order, leading zeros dropped, joined by "+"; undefined when any boat has none. */
export function tripKurs(kurs: readonly (string | null | undefined)[]): string | undefined {
  const numbers = kurs.map((k) => (k && /^[0-9]+$/.test(k.trim()) ? String(Number(k.trim())) : null));
  return numbers.length > 0 && numbers.length <= 3 && numbers.every((n) => n !== null) ? numbers.join('+') : undefined;
}

/** `content_id` for a trip or a route: `<from_pier_id>-<to_pier_id>`. */
export const pairId = (from: string, to: string): `${string}-${string}` => `${from}-${to}`;
