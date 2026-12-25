// The data package the server publishes for one lake, and that every client (web, iOS, Android)
// downloads and searches on the device. This file is the contract: old app versions stay
// installed for years, so never change the meaning of a field. Add fields, or bump
// `schemaVersion` and publish both versions side by side.
//
// Times are seconds after midnight of the service day. They can exceed 86400 for a trip that runs
// past midnight (the trip still belongs to the day it started). All dates are local Swiss dates
// (Europe/Zurich), written YYYY-MM-DD.

export const TIMETABLE_SCHEMA_VERSION = 1;

export interface TimetablePackage {
  schemaVersion: typeof TIMETABLE_SCHEMA_VERSION;
  lakeId: string; // e.g. "lake-lucerne"
  // No timestamp in here on purpose: the same data must always give byte-identical files, so a
  // changed hash means changed data. The generation time lives in the manifest.
  source: {
    name: string; // e.g. "opentransportdata.swiss GTFS"
    feed: string; // the feed version the data came from, e.g. "gtfs_fp2026_20260916"
  };
  // First and last service day covered. Outside this range the package knows nothing.
  validFrom: string;
  validUntil: string;
  timezone: 'Europe/Zurich';
  settings: TransferSettings;
  stops: TimetableStop[];
  lines: TimetableLine[];
  // Which days each running pattern is active on (indexed by TimetableTrip.service).
  services: TimetableService[];
  trips: TimetableTrip[];
}

export interface TransferSettings {
  // Shortest change allowed between two boats at the same stop. The official timetable defines no
  // rule for these stops, so this is our own value, checked against the public API.
  minTransferMinutes: number;
  // Longest wait worth offering as a connection.
  maxWaitMinutes: number;
  // Per-stop override of minTransferMinutes (stop id -> minutes).
  transferMinutesByStop: Record<string, number>;
  // Stops served by more than one line, where changing boats is possible. Informational.
  hubs: string[];
}

export interface TimetableStop {
  id: string; // the pier id used by the app and the public API, e.g. "8508492"
  name: string; // official name, e.g. "Luzern Bahnhofquai"
  shortName: string; // what riders see, e.g. "Luzern"
  lat: number;
  lon: number;
  // True when boats leave from several numbered piers at this stop (derived from the data).
  hasMultiplePiers: boolean;
  // Where each numbered pier is, for stops whose piers the official data places apart (Luzern,
  // Zürich Bürkliplatz, Wädenswil); absent everywhere else, also where several piers share one
  // point (Weggis). Optional and additive (2026-10-13): `lat`/`lon` above stay the stop's own point.
  piers?: TimetablePier[];
}

export interface TimetablePier {
  code: string; // the pier number as riders see it, e.g. "2"
  lat: number;
  lon: number;
}

export interface TimetableLine {
  id: string; // e.g. "3600"
  category: string; // "BAT" (motor vessel) or "BAV" (paddle steamer)
}

export interface TimetableService {
  id: string; // source id, kept for debugging
  // One bit per day starting at `validFrom` (bit i = validFrom + i days), least significant bit
  // first within each byte, base64 encoded. A set bit means the pattern runs that day.
  days: string;
}

// A stop call within a trip: [stopIndex, arrivalSec, departureSec, platform].
// stopIndex points into TimetablePackage.stops; platform is the pier number or null.
export type TimetableStopTime = [number, number, number, string | null];

export interface TimetableTrip {
  id: string; // source trip id
  line: string; // TimetableLine.id
  kurs: string; // the trip number without leading zeros, e.g. "29"; empty for a second operator's trip where it could be confused with the boat data's (pipeline/lakes.ts kursAgencies)
  headsign: string; // where the trip ends, as published
  service: number; // index into TimetablePackage.services
  stops: TimetableStopTime[];
  // Optional (added 2026-12-25): the trip numbers the same boat goes on as, joined into this trip
  // because riders stay on board (the feed's block_id, leaving the same pier the same minute it
  // arrives, e.g. CGN 232 + 233 Ouchy - St-Gingolph - Montreux). Absent on most trips.
  alsoKurs?: string[];
}

// Small file next to the package. It is the only thing that changes name-stably: clients fetch it
// (short cache) to learn which immutable, hash-named package file is current.
export interface TimetableManifest {
  schemaVersion: typeof TIMETABLE_SCHEMA_VERSION;
  lakeId: string;
  generatedAt: string;
  source: { name: string; feed: string };
  timetable: { path: string; sha256: string; bytes: number };
}

// Which boat sails which trip, published alongside the timetable so every client - web, iOS,
// Android - gets it the same way instead of it being baked into one platform's build. Same
// contract rules as TimetablePackage above: never change a field's meaning, bump
// VESSELS_SCHEMA_VERSION instead.
export const VESSELS_SCHEMA_VERSION = 1;

export interface VesselInfo {
  id: string; // e.g. "ms-diamant"
  name: string; // e.g. "MS Diamant"
  eni: string; // European Vessel Identification Number, '' when not published
  type: 'motor' | 'steam' | 'catamaran';
  lines: string[]; // lines the boat is known to serve, e.g. ["BAT 3600"]; [] = not published
  amenities: string[]; // AmenityTag values (see src/types.ts) - kept as string[] here so this
  // package format has no dependency on the app's own UI types
  description: string;
}

export interface VesselsPackage {
  schemaVersion: typeof VESSELS_SCHEMA_VERSION;
  lakeId: string;
  source: string; // where the boat-to-trip assignments come from, e.g. a scraper's SOURCE_URL
  // Only the vessels that actually operate on this lake - never the full cross-lake catalog.
  catalog: Record<string, VesselInfo>; // vessel id -> info
  // Kurs-to-boat assignments, already resolved to catalog ids: every client does one map lookup,
  // never re-implements an operator's own name spelling quirks (prefix-stripping, accent-folding,
  // etc.) - that matching happens once, here, at publish time. YYYY-MM-DD -> Kurs number (no
  // leading zeros) -> vessel id. A day/Kurs absent here means not known, never guessed.
  allocations: Record<string, Record<string, string>>;
}

// Small file next to the vessels package, same role as TimetableManifest above.
export interface VesselsManifest {
  schemaVersion: typeof VESSELS_SCHEMA_VERSION;
  lakeId: string;
  generatedAt: string;
  source: string;
  vessels: { path: string; sha256: string; bytes: number };
}

// Special cruises: evening and themed sailings an operator deploys a boat for but that are not in
// the public timetable (a Kurs + first departure + last arrival the TimetablePackage doesn't run
// that day). Paid native apps only - the web app never shows them. Published per lake next to the
// timetable (<lake>/cruises-manifest.json + cruises.<hash>.json) for lakes whose operator publishes
// its deployments (Lucerne: SGV, Zurich: ZSG). The operator gives no name or description for
// them, so there is none here: only day, Kurs, stops and times. The boat comes from the vessels
// package (allocations[date][kurs]), which already resolves every Kurs, cruises included.
// Same contract rules as above: never change a field's meaning, bump CRUISES_SCHEMA_VERSION.
export const CRUISES_SCHEMA_VERSION = 1;

export interface CruiseStop {
  // Our pier id, resolved from the operator's stop name at publish time (so clients never match
  // names); null only if the operator names a stop we don't have.
  pierId: string | null;
  name: string; // the operator's own spelling, e.g. "Küssnacht am Rigi"
  // Seconds after midnight of the cruise's `date`, Swiss time; can exceed 86400 past midnight,
  // same convention as TimetableStopTime.
  time: number;
}

// Text in the languages an operator (or our reviewed translation) provides; `en` is always present
// on operator-listed cruises. More languages are added later without changing this shape.
// A text in the languages Lacus is written in. `en` is always there where the text is; de/fr/it are
// the operator's own text in that language, else a reviewed translation of the English (since
// 2026-12-13: src/data/cruiseTranslations.json, filled in at publish time). An app shows its own
// language, else `en`; Swiss German (gsw) shows `de`.
export type LocalizedText = Partial<Record<'en' | DataLang, string>>;

/** The languages other than English that data texts are translated into (see LocalizedText). */
// Arabic, Japanese, Simplified Chinese and Hindi since 2026-12-24 (additive: older readers ignore them).
export type DataLang = 'de' | 'fr' | 'it' | 'ar' | 'ja' | 'zh' | 'hi';
export const DATA_LANGS: readonly DataLang[] = ['de', 'fr', 'it', 'ar', 'ja', 'zh', 'hi'];

export interface Cruise {
  date: string; // YYYY-MM-DD, Swiss service day
  // Without leading zeros, e.g. "108" - the key into the vessels package's allocations. Empty ("")
  // for a cruise found on the operator's own event pages, which give no Kurs (so no boat lookup).
  kurs: string;
  stops: CruiseStop[]; // in sailing order, at least two
  // Optional, only on cruises found on the operator's own event pages (added 2026-10-07; additive,
  // older clients ignore them). Always the operator's own information, never invented.
  operator?: string; // e.g. "BSG", "LNM", "SGZ", "Vorarlberg Lines"
  title?: LocalizedText; // the operator's name for the cruise ("Fondue-Schiff"), with an English `en`
  description?: LocalizedText; // only where the operator writes one in that language
  // The languages in which `description` is the operator's own words (added 2026-12-13, additive).
  // Every other language in it is our reviewed translation, which the apps label as translated
  // ("Text from BSG, translated"). Absent on older packages: treat every language as the operator's.
  descriptionOwn?: ('en' | DataLang)[];
  url?: string; // the operator's page for this cruise, which is also where it's booked
  price?: { amount: number; currency: 'CHF' | 'EUR' }; // the adult price, "from"
  soldOut?: boolean; // the operator marks this date as fully booked
}

export interface CruisesPackage {
  schemaVersion: typeof CRUISES_SCHEMA_VERSION;
  lakeId: string;
  source: string; // the operator page the deployments (or, for operator-listed cruises, the events) were scraped from
  // The days that were checked: a day in this range with no cruise means none is deployed, a day
  // outside it means unknown. Starts at the publish day (past days are dropped).
  validFrom: string;
  validUntil: string;
  cruises: Cruise[]; // sorted by date, then first departure
}

// Small file next to the cruises package, same role as TimetableManifest above.
export interface CruisesManifest {
  schemaVersion: typeof CRUISES_SCHEMA_VERSION;
  lakeId: string;
  generatedAt: string;
  source: string;
  cruises: { path: string; sha256: string; bytes: number };
}

// How to build each lake's "Buy ticket" link - one file for every lake, hand-maintained in
// src/data/shopLinks.json and published to the bucket root, so web, iOS and Android all render the
// same links from the same data and a changed or new link needs no app release. Same contract
// rules as above: never change a field's meaning, bump SHOP_LINKS_SCHEMA_VERSION instead.
export const SHOP_LINKS_SCHEMA_VERSION = 1;

// Placeholders a `search` rule's param values may contain. All times are Swiss (Europe/Zurich), for
// the trip's first departure; `from` is that first departure's pier, `to` the last arrival's.
//   {date} YYYY-MM-DD   {time} HH:MM
//   {from.token} {to.token}        the pier's entry in `stations`
//   {from.name} {to.name}          the rider-facing short pier name (pierLabel)
//   {from.fullName} {to.fullName}  the official station name (pierFullName)
// A value is sent as-is once placeholders are replaced. If any placeholder can't be filled (pier
// not in `stations`, no full name, unknown placeholder), the link is `fallbackUrl`, or no link at
// all (button disabled) when there is none.
export const SHOP_LINK_PLACEHOLDERS = [
  'date',
  'time',
  'from.token',
  'to.token',
  'from.name',
  'to.name',
  'from.fullName',
  'to.fullName',
] as const;

export interface ShopLinkRule {
  // Short name riders know the ticket issuer by ("SGV", "ZVV"); '' when there isn't one.
  issuer: string;
  // 'search': a link to this exact trip, `url` + `params` rendered as a query string.
  // 'page': `url` as-is for every trip on the lake - the operator's ticket or timetable page,
  // for shops that can't be deep-linked (see `note`).
  kind: 'search' | 'page';
  url: string;
  // In order, [query param name, value template]; serialised like the browser's URLSearchParams
  // (application/x-www-form-urlencoded: space -> '+', everything but A-Za-z0-9*-._ percent-encoded).
  params?: [string, string][];
  // Our pier id -> the operator's own station token, for {from.token}/{to.token}.
  stations?: Record<string, string>;
  fallbackUrl?: string;
  // For humans: how this was verified, or why the lake has no trip link. Never shown to riders.
  note: string;
}

export interface ShopLinksPackage {
  schemaVersion: typeof SHOP_LINKS_SCHEMA_VERSION;
  // Lake id -> rule. A lake that isn't here has no ticket link.
  lakes: Record<string, ShopLinkRule>;
}

// Small file next to the shop-links package at the bucket root, same role as TimetableManifest.
export interface ShopLinksManifest {
  schemaVersion: typeof SHOP_LINKS_SCHEMA_VERSION;
  generatedAt: string;
  shopLinks: { path: string; sha256: string; bytes: number };
}

// Lakes and piers as riders see them, one file for every platform: src/data/directory.json,
// published to the bucket root as directory-manifest.json + directory.<hash>.json. Apps and the web
// read names, lists, order and popular piers from here, never from their own code, so a correction
// or a new pier needs no app release. Additive changes only; bump the version to change a meaning.
export const DIRECTORY_SCHEMA_VERSION = 1;

export interface DirectoryPier {
  id: string; // national didok number (exceptions noted in CLAUDE.md)
  name: string; // short place name riders see, unique within a lake
  fullName?: string; // official station name, only where it differs; still searchable
  hasMultiplePiers?: boolean; // several numbered landings, so "Pier 2" is worth showing
}

export interface DirectoryLake {
  id: string; // e.g. "lake-lucerne", the id every package uses
  name: string; // "Lake Lucerne"
  localName: string; // "Vierwaldstättersee"
  // The lake's name in each app/site language other than English (added 2026-12-13, additive):
  // de "Vierwaldstättersee", fr "Lac des Quatre-Cantons", it "Lago dei Quattro Cantoni". Show it
  // when the app runs in that language; English and any other language use `name`. Swiss German
  // readers get `de`. Same names as the website's (src/i18n/i18n.ts; npm run test:data checks).
  names?: DirectoryNames;
  active: boolean;
  region: string | null; // a DirectoryRegion id; null for the popular lakes listed first
  piers: string; // key into pierLists (Neuchâtel and Murten share one)
  popularPiers: string[]; // most popular first; the first is the lake's hub pier (Schedules)
}

export interface DirectoryRegion {
  id: string;
  label: string; // Switzerland Tourism's region name
  labels?: DirectoryNames; // the same in de/fr/it (Switzerland Tourism's own), additive like `names`
}

/** A name in the languages besides English that the apps and the site are written in. */
export interface DirectoryNames {
  de: string;
  fr: string;
  it: string;
  // Since 2026-12-24 (additive; older apps read de/fr/it only).
  ar?: string;
  ja?: string;
  zh?: string;
  hi?: string;
}

export interface DirectoryPackage {
  schemaVersion: typeof DIRECTORY_SCHEMA_VERSION;
  note: string;
  regions: DirectoryRegion[];
  lakes: DirectoryLake[]; // in Home order
  pierLists: Record<string, DirectoryPier[]>;
}

export interface DirectoryManifest {
  schemaVersion: typeof DIRECTORY_SCHEMA_VERSION;
  generatedAt: string;
  directory: { path: string; sha256: string; bytes: number };
}

// Notices: a short message on a lake whose timetable is off from normal (low water, a pier not
// served), one file for every platform: src/data/notices.json, published to the bucket root as
// notices-manifest.json + notices.<hash>.json, like the directory above. Apps and the web show a
// notice on that lake's search (a slim bar with the title; a tap shows the details) on the days
// from `from` to `until`, so wording changes, new notices and removals need no app release. The
// text is the operator's own announcement in our words, never a guess; trips the operator has
// withdrawn are still handled by serviceChanges.json, the notice only explains them.
// Additive changes only; bump the version to change a meaning.
export const NOTICES_SCHEMA_VERSION = 1;

export interface LakeNotice {
  id: string; // stable, e.g. "zsg-low-water-2026"; lets an app remember a notice it showed
  lakeId: string; // the lake whose search shows it, e.g. "lake-zurich"
  from: string; // first day it applies, YYYY-MM-DD (Swiss date)
  until: string | null; // last day it applies, inclusive; null = until further notice
  title: string; // the bar's text, short: "Low water: reduced timetable"
  details: string[]; // what a tap shows, one short paragraph each, in order
  source: { name: string; url: string }; // the operator's own page, linked under the details
  updated: string; // YYYY-MM-DD the text was last checked against the source
  // The title and details in German, French and Italian (added 2026-12-13, additive; same length
  // limit, same number of paragraphs). An app shows its own language, else the English; Swiss German
  // (gsw) shows `de`.
  i18n?: Partial<Record<DataLang, { title: string; details: string[] }>>;
}

export interface NoticesPackage {
  schemaVersion: typeof NOTICES_SCHEMA_VERSION;
  note: string;
  notices: LakeNotice[];
}

export interface NoticesManifest {
  schemaVersion: typeof NOTICES_SCHEMA_VERSION;
  generatedAt: string;
  notices: { path: string; sha256: string; bytes: number };
}

// ---- Water taxis (src/data/waterTaxis.json, published like the notices) ----------------------------
// On-call boats with no timetable: a rider phones or books them. Search results show one card per
// taxi whose area covers both piers of the search (see `waterTaxisFor` in src/waterTaxis.ts, ported
// by the apps). Every field is what the operator publishes on its own page; a field it doesn't
// publish is null, never estimated.

export const WATER_TAXIS_SCHEMA_VERSION = 1;

export interface WaterTaxi {
  id: string; // stable, e.g. "lucerne-speedy-taxiboot"
  lakeId: string;
  name: string; // the operator's name for the service: "Speedy Taxiboot"
  area: string; // what it covers, in the operator's terms, in English: "Anywhere on the lake"
  // The piers it serves: both ends of a search must be among them. "all" = every pier of the lake.
  piers: 'all' | string[];
  // When set, at least one end of a search must be one of these (the operator's own base or the
  // one place it serves, e.g. Ufenau): a taxi that only runs from Weggis isn't offered Luzern-Vitznau.
  oneEndAt?: string[];
  // Season as published, as MM-DD, inclusive (may wrap the new year). Absent = all year or not
  // published; outside it the taxi isn't offered for the searched date.
  season?: { from: string; until: string };
  hours: string | null; // as published, in English: "Daily from 09:00 to sunset"
  price: string | null; // as published, in English: "CHF 3 per minute of travel"
  capacity: number | null; // most passengers per boat, as published
  phone: string | null; // E.164: "+41794458773"
  whatsapp?: true; // the operator asks for bookings by WhatsApp on that number
  booking: { url: string; online: boolean }; // its taxi or booking page; online = it takes bookings there
  source: string; // the operator's page these facts come from
  updated: string; // YYYY-MM-DD the facts were last checked there
  // The same texts in German, French and Italian (added 2026-12-13, additive): each language has
  // every one of area/hours/price that is text above. An app shows its own language, else the
  // English fields; Swiss German (gsw) shows `de`.
  i18n?: Partial<Record<DataLang, { area: string; hours?: string; price?: string }>>;
}

export interface WaterTaxisPackage {
  schemaVersion: typeof WATER_TAXIS_SCHEMA_VERSION;
  note: string;
  taxis: WaterTaxi[];
}

export interface WaterTaxisManifest {
  schemaVersion: typeof WATER_TAXIS_SCHEMA_VERSION;
  generatedAt: string;
  waterTaxis: { path: string; sha256: string; bytes: number };
}

// ---- Lake facts (src/data/lakeFacts.json, published like the notices) ------------------------------
// The figures and short facts the apps show about a lake on Home, in English, German, French and
// Italian. Until 2026-12-18 the apps bundled the file, so a corrected translation needed an app
// release (owner: translations must never need one). Now published to the bucket root as
// lake-facts-manifest.json + lake-facts.<hash>.json; the apps keep a bundled copy for their first
// start only, like the directory. Additive changes only; bump the version to change a meaning.
export const LAKE_FACTS_SCHEMA_VERSION = 1;

export interface LakeFactsEntry {
  // Figures; null (or left out) when no source gives one, and the apps then show none.
  areaKm2?: number | null;
  maxDepthM?: number | null;
  elevationM?: number | null;
  lengthKm?: number | null;
  countries?: string[]; // ISO codes of the shore countries, e.g. ["CH", "IT"]
  facts: (Record<'en' | DataLang, string>)[]; // in order; every fact in all eight languages
  source: string; // https link the figures come from
}

export interface LakeFactsPackage {
  schemaVersion: typeof LAKE_FACTS_SCHEMA_VERSION;
  retrieved: string;
  note: string;
  lakes: Record<string, LakeFactsEntry>; // keyed by lake id
}

export interface LakeFactsManifest {
  schemaVersion: typeof LAKE_FACTS_SCHEMA_VERSION;
  generatedAt: string;
  lakeFacts: { path: string; sha256: string; bytes: number };
}

// ---- App texts (src/data/appTexts.json, published like the notices) --------------------------------
// Corrections to the apps' own on-screen texts (iOS Localizable.xcstrings, Android strings.xml), so a
// wrong or clumsy translation is fixed without an app release (owner, 2026-12-18). Published to the
// bucket root as app-texts-manifest.json + app-texts.<hash>.json. Each app lays its platform's
// corrections over its bundled texts with one shared rule (src/appTexts.ts, checked against
// pipeline/tests/fixtures/app-text-vectors.json): a correction applies only while `english` is
// exactly the app's bundled English for that key (so it falls away by itself once a release changes
// the English) and only when its placeholders (%@, %d, %1$s …) are the bundled text's. Plain strings
// only; plurals and the texts iOS shows itself (InfoPlist permission texts) still need a release.
// Fold corrections into the apps' string files at their next release and remove them here.
// Additive changes only; bump the version to change a meaning.
export const APP_TEXTS_SCHEMA_VERSION = 1;

/** The languages the apps are in; Swiss German (gsw) has texts of its own. */
// Arabic, Japanese, Simplified Chinese (zh) and Hindi since 2026-12-24 (iOS build 55, Android versionCode 17).
export type AppTextLang = 'en' | 'de' | 'fr' | 'it' | 'gsw' | 'ar' | 'ja' | 'zh' | 'hi';
export const APP_TEXT_LANGS: readonly AppTextLang[] = ['en', 'de', 'fr', 'it', 'gsw', 'ar', 'ja', 'zh', 'hi'];

export interface AppTextCorrection {
  english: string; // the app's bundled English for this key, exactly as the app has it (escapes resolved)
  texts: Partial<Record<AppTextLang, string>>; // the corrected text per language; languages left out keep the bundled text
  note: string; // why, e.g. "Audit 2026-12-18: wrong case"
  updated: string; // YYYY-MM-DD
}

export interface AppTextsPackage {
  schemaVersion: typeof APP_TEXTS_SCHEMA_VERSION;
  note: string;
  // iOS: keyed by the string catalog's key (Localizable.xcstrings). Android: keyed by the string
  // resource's name (res/values/strings.xml).
  ios: Record<string, AppTextCorrection>;
  android: Record<string, AppTextCorrection>;
}

export interface AppTextsManifest {
  schemaVersion: typeof APP_TEXTS_SCHEMA_VERSION;
  generatedAt: string;
  appTexts: { path: string; sha256: string; bytes: number };
}
