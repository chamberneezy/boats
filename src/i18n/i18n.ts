// Languages of the web (owner, 2026-12-13): the site is to rank for many keywords and be found by
// AI answers in several languages, web only. English stays at the root (/lakes/lucerne); every
// other language is a prefix with its own words and lake names in the address, e.g.
// /de/see/vierwaldstaettersee (owner: "see", not "seen", for one lake). A page exists in a
// language only once its content does (a lake guide is src/content/lakes/<lake>.<lang>.md), so
// adding a language's words here publishes nothing by itself.
//
// Translations of the strings below are drafts for the owner's review, like the guides.

// gsw = Swiss German (owner, 2026-12-13: for local readers, written in Lucerne dialect). Google's
// hreflang takes two-letter codes only, so gsw pages are listed in the sitemap but not linked as
// language versions (scripts/prerender.mjs); their addresses use Standard German words.
import * as AR from './lang/ar.guide.ts';
import * as HI from './lang/hi.guide.ts';
import * as JA from './lang/ja.guide.ts';
import * as ZH from './lang/zh.guide.ts';

export const LANGS = ['en', 'de', 'fr', 'it', 'gsw', 'ar', 'ja', 'zh', 'hi'] as const;
export type Lang = (typeof LANGS)[number];

export const isLang = (value: string | undefined): value is Lang => LANGS.includes(value as Lang);

/** Each language in its own name, for the links between versions. */
export const LANG_NAMES: Record<Lang, string> = {
  en: 'English',
  de: 'Deutsch',
  fr: 'Français',
  it: 'Italiano',
  gsw: 'Schwiizerdütsch',
  ar: 'العربية',
  ja: '日本語',
  zh: '中文',
  hi: 'हिन्दी',
};

/** Arabic reads right to left; the page's `dir` follows (useDocumentLang, the pre-render). */
export const RTL_LANGS: readonly Lang[] = ['ar'];
export const dirOf = (lang: Lang): 'rtl' | 'ltr' => (RTL_LANGS.includes(lang) ? 'rtl' : 'ltr');

/** "Luzern → Weggis" as a line of text. Right to left the origin stands on the right and the arrow
 *  points left ("Weggis ← Luzern" on screen), like the trip cards and the apps; each name is isolated
 *  (U+2068 ... U+2069) so the Latin names don't run together into one left-to-right stretch. */
export const routeText = (from: string, to: string, lang: Lang): string =>
  dirOf(lang) === 'rtl' ? `\u2068${from}\u2069 ← \u2068${to}\u2069` : `${from} → ${to}`;

/** The arrow before a destination ("→ Weggis"), pointing the way the line reads. */
export const toArrow = (lang: Lang): string => (dirOf(lang) === 'rtl' ? '←' : '→');

/** The <html lang> / hreflang code: Chinese is Simplified Chinese (zh-Hans); the rest their own. */
export const htmlLangOf = (lang: Lang) => (lang === 'zh' ? 'zh-Hans' : lang);

/** Where a page not yet written in a language links instead: Swiss German readers to Standard German. */
export const FALLBACK_LANG: Record<Lang, Lang> = { en: 'en', de: 'en', fr: 'en', it: 'en', gsw: 'de', ar: 'en', ja: 'en', zh: 'en', hi: 'en' };

// ---- Addresses ---------------------------------------------------------------------------------

/** The word for "lakes" (the overview) and for one lake (a guide) in each language's addresses. */
// Arabic, Japanese, Chinese and Hindi (2026-12-24) use the English words and slugs after their
// prefix (/ja/lakes/lucerne, /ar/search/lucerne, /hi/pier/weggis): plain ASCII addresses.
const LAKES_WORD: Record<Lang, string> = { en: 'lakes', de: 'seen', fr: 'lacs', it: 'laghi', gsw: 'seen', ar: 'lakes', ja: 'lakes', zh: 'lakes', hi: 'lakes' };
const LAKE_WORD: Record<Lang, string> = { en: 'lakes', de: 'see', fr: 'lac', it: 'lago', gsw: 'see', ar: 'lakes', ja: 'lakes', zh: 'lakes', hi: 'lakes' };

const NEW_LANGS = { ar: AR, ja: JA, zh: ZH, hi: HI } as const;
type NewLang = keyof typeof NEW_LANGS;

/** Each lake's name in each language: as riders search for it. */
const BASE_LAKE_NAMES: Record<string, Record<Exclude<Lang, NewLang>, string>> = {
  'lake-lucerne': { en: 'Lake Lucerne', de: 'Vierwaldstättersee', fr: 'Lac des Quatre-Cantons', it: 'Lago dei Quattro Cantoni', gsw: 'Vierwaldstättersee' },
  'lake-geneva': { en: 'Lake Geneva', de: 'Genfersee', fr: 'Lac Léman', it: 'Lago Lemano', gsw: 'Genfersee' },
  'lake-zurich': { en: 'Lake Zurich', de: 'Zürichsee', fr: 'Lac de Zurich', it: 'Lago di Zurigo', gsw: 'Zürisee' },
  'lake-zug': { en: 'Lake Zug', de: 'Zugersee', fr: 'Lac de Zoug', it: 'Lago di Zugo', gsw: 'Zugersee' },
  'lake-thun': { en: 'Lake Thun', de: 'Thunersee', fr: 'Lac de Thoune', it: 'Lago di Thun', gsw: 'Thunersee' },
  'lake-brienz': { en: 'Lake Brienz', de: 'Brienzersee', fr: 'Lac de Brienz', it: 'Lago di Brienz', gsw: 'Brienzersee' },
  'lake-neuchatel': { en: 'Lake Neuchâtel', de: 'Neuenburgersee', fr: 'Lac de Neuchâtel', it: 'Lago di Neuchâtel', gsw: 'Neueburgersee' },
  'lake-biel': { en: 'Lake Biel', de: 'Bielersee', fr: 'Lac de Bienne', it: 'Lago di Bienne', gsw: 'Bielersee' },
  'lake-murten': { en: 'Lake Murten', de: 'Murtensee', fr: 'Lac de Morat', it: 'Lago di Morat', gsw: 'Murtesee' },
  'lake-constance': { en: 'Lake Constance', de: 'Bodensee', fr: 'Lac de Constance', it: 'Lago di Costanza', gsw: 'Bodesee' },
  'lake-lugano': { en: 'Lake Lugano', de: 'Luganersee', fr: 'Lac de Lugano', it: 'Lago di Lugano', gsw: 'Luganersee' },
  'lake-maggiore': { en: 'Lake Maggiore', de: 'Lago Maggiore', fr: 'Lac Majeur', it: 'Lago Maggiore', gsw: 'Lago Maggiore' },
};

/** Each lake's part of a guide's address. English keeps the slugs it has always had. */
const BASE_LAKE_SLUGS: Record<string, Record<Exclude<Lang, NewLang>, string>> = {
  'lake-lucerne': { en: 'lucerne', de: 'vierwaldstaettersee', fr: 'quatre-cantons', it: 'quattro-cantoni', gsw: 'vierwaldstaettersee' },
  'lake-geneva': { en: 'geneva', de: 'genfersee', fr: 'leman', it: 'lemano', gsw: 'genfersee' },
  'lake-zurich': { en: 'zurich', de: 'zuerichsee', fr: 'zurich', it: 'zurigo', gsw: 'zuerichsee' },
  'lake-zug': { en: 'zug', de: 'zugersee', fr: 'zoug', it: 'zugo', gsw: 'zugersee' },
  'lake-thun': { en: 'thun', de: 'thunersee', fr: 'thoune', it: 'thun', gsw: 'thunersee' },
  'lake-brienz': { en: 'brienz', de: 'brienzersee', fr: 'brienz', it: 'brienz', gsw: 'brienzersee' },
  'lake-neuchatel': { en: 'neuchatel', de: 'neuenburgersee', fr: 'neuchatel', it: 'neuchatel', gsw: 'neuenburgersee' },
  'lake-biel': { en: 'biel', de: 'bielersee', fr: 'bienne', it: 'bienne', gsw: 'bielersee' },
  'lake-murten': { en: 'murten', de: 'murtensee', fr: 'morat', it: 'morat', gsw: 'murtensee' },
  'lake-constance': { en: 'constance', de: 'bodensee', fr: 'constance', it: 'costanza', gsw: 'bodensee' },
  'lake-lugano': { en: 'lugano', de: 'luganersee', fr: 'lugano', it: 'lugano', gsw: 'luganersee' },
  'lake-maggiore': { en: 'maggiore', de: 'lago-maggiore', fr: 'majeur', it: 'maggiore', gsw: 'lago-maggiore' },
};

/** Each lake's name in each language: as riders search for it. */
export const LAKE_NAMES: Record<string, Record<Lang, string>> = Object.fromEntries(
  Object.entries(BASE_LAKE_NAMES).map(([id, names]) => [
    id,
    { ...names, ...Object.fromEntries(Object.entries(NEW_LANGS).map(([lang, m]) => [lang, m.lakeNames[id] ?? names.en])) } as Record<Lang, string>,
  ]),
);

/** Each lake's part of a guide's address. English keeps the slugs it has always had; the new
 *  languages use the English slug. */
export const LAKE_SLUGS: Record<string, Record<Lang, string>> = Object.fromEntries(
  Object.entries(BASE_LAKE_SLUGS).map(([id, slugs]) => [id, { ...slugs, ar: slugs.en, ja: slugs.en, zh: slugs.en, hi: slugs.en }]),
);

const prefix = (lang: Lang) => (lang === 'en' ? '' : `/${lang}`);

/** The lakes overview in a language: /lakes, /de/seen, /fr/lacs, /it/laghi. */
export const lakesPathIn = (lang: Lang) => `${prefix(lang)}/${LAKES_WORD[lang]}`;

/** The route pattern of a guide in a language: /lakes/:slug, /de/see/:slug ... */
export const guideRouteIn = (lang: Lang) => `${prefix(lang)}/${LAKE_WORD[lang]}/:slug`;

/** A lake guide's address in a language. */
export const guidePathIn = (lakeId: string, lang: Lang) =>
  `${prefix(lang)}/${LAKE_WORD[lang]}/${LAKE_SLUGS[lakeId]?.[lang] ?? lakeId.replace(/^lake-/, '')}`;

/** The lake a guide address's slug stands for, in that language. */
export const lakeIdForSlug = (slug: string | undefined, lang: Lang) =>
  Object.keys(LAKE_SLUGS).find((lakeId) => LAKE_SLUGS[lakeId][lang] === slug);

export const lakeNameIn = (lakeId: string, lang: Lang) => LAKE_NAMES[lakeId]?.[lang] ?? LAKE_NAMES[lakeId]?.en ?? lakeId;

// ---- The site's other pages in a language (2026-12-16) ----------------------------------------
// Search, trips, Timetables, Help, About, the legal notice, privacy and the pier and route pages exist in English, German, French and Italian. Swiss
// German has guides only; a Swiss German reader's links lead to the Standard German pages.

export const UI_LANGS = ['en', 'de', 'fr', 'it', 'ar', 'ja', 'zh', 'hi'] as const;
export type UiLang = (typeof UI_LANGS)[number];
/** The comma between two parts of a phrase: Arabic, Japanese and Chinese have their own. */
export const commaIn = (lang: UiLang) => ({ ar: '، ', ja: '、', zh: '，' } as Partial<Record<UiLang, string>>)[lang] ?? ', ';

/** A trip's length, "1 h 5 min" / "40 min" (English, German, French and Italian all write it so);
 *  Japanese, Chinese, Arabic and Hindi in their own units (2026-12-24). */
export function minutesIn(minutes: number, lang: UiLang = 'en'): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const units: Partial<Record<UiLang, [(h: number) => string, (m: number) => string, string]>> = {
    ja: [(n) => `${n}時間`, (n) => `${n}分`, ''],
    zh: [(n) => `${n}小时`, (n) => `${n}分钟`, ''],
    ar: [(n) => `${n} س`, (n) => `${n} د`, ' '],
    hi: [(n) => `${n} ${n === 1 ? 'घंटा' : 'घंटे'}`, (n) => `${n} मिनट`, ' '],
  };
  const [hours, mins, gap] = units[lang] ?? [(n: number) => `${n} h`, (n: number) => `${n} min`, ' '];
  if (h === 0) return mins(m);
  return m ? `${hours(h)}${gap}${mins(m)}` : hours(h);
}

/** The language a published data text (notice, water taxi, cruise) carries for a page; English has
 *  none (the text itself), Swiss German reads the German (since 2026-12-24 all seven others exist). */
export const dataLangOf = (lang: Lang): Exclude<UiLang, 'en'> | null => {
  const ui = lang === 'gsw' ? 'de' : lang;
  return ui === 'en' ? null : ui;
};

/** The language of the site's own words on a page in `lang`: Swiss German pages use Standard German. */
export const uiLangOf = (lang: Lang): UiLang => (lang === 'gsw' ? 'de' : lang);

/** Each page's word in the address, per language. English keeps the addresses it has always had. */
const BASE_PAGE_WORDS = {
  search: { en: 'search', de: 'suche', fr: 'recherche', it: 'ricerca' },
  trip: { en: 'trip', de: 'fahrt', fr: 'trajet', it: 'corsa' },
  schedules: { en: 'schedules', de: 'fahrplaene', fr: 'horaires', it: 'orari' },
  help: { en: 'help', de: 'hilfe', fr: 'aide', it: 'aiuto' },
  about: { en: 'about', de: 'ueber-lacus', fr: 'a-propos', it: 'chi-siamo' },
  // Legal notice and privacy (2026-12-18).
  legal: { en: 'legal', de: 'impressum', fr: 'mentions-legales', it: 'note-legali' },
  privacy: { en: 'privacy', de: 'datenschutz', fr: 'protection-donnees', it: 'protezione-dati' },
  // A pier's page and a route's page (src/places.ts): /pier/weggis, /de/schiff/luzern-nach-weggis.
  pier: { en: 'pier', de: 'steg', fr: 'debarcadere', it: 'approdo' },
  boat: { en: 'boat', de: 'schiff', fr: 'bateau', it: 'battello' },
  // The planner page (src/pages/PlannerPage.tsx, 2026-12-26).
  planner: { en: 'boat-trips-switzerland', de: 'schifffahrten-schweiz', fr: 'excursions-bateau-suisse', it: 'gite-in-battello-svizzera' },
} satisfies Record<string, Record<Exclude<UiLang, NewLang>, string>>;
export type PageKind = keyof typeof BASE_PAGE_WORDS;
/** The new languages (2026-12-24) use the English words after their prefix: /ja/search, /ar/help. */
const PAGE_WORDS = Object.fromEntries(
  Object.entries(BASE_PAGE_WORDS).map(([page, words]) => [page, { ...words, ar: words.en, ja: words.en, zh: words.en, hi: words.en }]),
) as Record<PageKind, Record<UiLang, string>>;

/** A page's address in a language: /schedules, /de/fahrplaene, /fr/horaires ... */
export const pagePathIn = (page: PageKind, lang: UiLang) => `${prefix(lang)}/${PAGE_WORDS[page][lang]}`;

/** The lake's part of a search or trip address: English keeps the lake's id (/search/lake-lucerne),
 *  the other languages use the lake's own slug (/de/suche/vierwaldstaettersee). */
export const lakeSlugIn = (lakeId: string, lang: UiLang) => (lang === 'en' ? lakeId : (LAKE_SLUGS[lakeId]?.[lang] ?? lakeId));

/** The lake a search or trip address's lake part stands for, in that language. */
export const lakeIdFromSlug = (slug: string | undefined, lang: UiLang) =>
  lang === 'en' ? slug : (lakeIdForSlug(slug, lang) ?? (slug && slug in LAKE_SLUGS ? slug : undefined));

/** The route pattern of the search or a trip in a language: /search/:lake, /de/suche/:lake ... */
export const lakePageRouteIn = (page: 'search' | 'trip', lang: UiLang) => `${pagePathIn(page, lang)}/:lake`;

/** French and Italian write a lake's name in lower case inside a sentence ("sur le lac Léman"). */
export const lakeInSentence = (lake: string, lang: Lang) => (lang === 'fr' || lang === 'it' ? lake.replace(/^(Lac|Lago)\b/, (word) => word.toLowerCase()) : lake);

/** Dates and numbers are written the way each language's Swiss readers write them. */
// Arabic keeps Western digits, as the timetable's times (owner's site style), hence -u-nu-latn.
export const LOCALES: Record<UiLang, string> = { en: 'en-GB', de: 'de-CH', fr: 'fr-CH', it: 'it-CH', ar: 'ar-u-nu-latn', ja: 'ja-JP', zh: 'zh-CN', hi: 'hi-IN' };

// ---- Words on the pages ------------------------------------------------------------------------

const EN = {
  // Lake guide
  allLakes: 'Lake guides',
  planYourTrip: 'Plan your trip',
  planYourTripText: 'Every pier and every boat on the lake, for the day you choose.',
  searchTrips: 'Search trips',
  findYourTripOn: (lake: string) => `Find your trip on ${lake}`,
  searchCardText: 'Any two piers, any date in the timetable, with the boat that runs it.',
  photo: 'Photo',
  alsoIn: 'Also in',
  /** Put after a label ("Photo:"): French takes a no-break space before it. */
  colon: ':',
  // The guide's Markdown: what the text calls these, so the page can recognise them.
  faqHeading: 'Frequently asked questions',
  tableFrom: 'From',
  tableTo: 'To',
  perDayPrefix: 'Boats per day,',
  about: 'about ',
  // Popular trips table
  trip: 'Trip',
  time: 'Time',
  boatsADay: 'Boats a day, ',
  fastest: 'fastest',
  // Lakes overview
  lakesTitle: 'Swiss lakes by boat: lake guides — Lacus',
  lakesDescription:
    'Boat trips on the twelve Swiss lakes: guides to each lake’s boats, piers, timetables, passes and special cruises, and a search for every trip.',
  lakesHeading: 'Swiss lakes by boat',
  lakesIntro:
    'Where the boats go, how long trips take, when they run and which passes are valid, lake by lake. Then find your trip in one search.',
  statLakes: 'Lakes',
  statPiers: 'Piers',
  statSearch: 'Search for all',
  readGuide: 'Read the guide →',
  readGuideIn: (lake: string) => `${lake}: read the guide`,
  /** On a card whose lake has no guide in this language yet: it opens the FALLBACK_LANG one. */
  guideInFallback: 'Guide in English →',
  guideSoon: 'Guide coming soon',
  // The guide's list of its piers, each a link to the pier's page.
  piersOn: (lake: string) => `Piers on ${lake}`,
  piersOnText: 'Each pier’s page shows where its boats go and every boat of the day.',
};

export type Strings = typeof EN;

const DE: Strings = {
  allLakes: 'Alle Seen',
  planYourTrip: 'Fahrt planen',
  planYourTripText: 'Jede Anlegestelle und jedes Schiff auf dem See, für den Tag Ihrer Wahl.',
  searchTrips: 'Fahrten suchen',
  findYourTripOn: (lake) => `Finden Sie Ihre Fahrt auf dem ${lake}`,
  searchCardText: 'Zwei beliebige Anlegestellen, jedes Datum im Fahrplan, mit dem eingesetzten Schiff.',
  photo: 'Foto',
  alsoIn: 'Auch auf',
  colon: ':',
  faqHeading: 'Häufige Fragen',
  tableFrom: 'Von',
  tableTo: 'Nach',
  perDayPrefix: 'Schiffe pro Tag,',
  about: 'ca. ',
  trip: 'Fahrt',
  time: 'Fahrzeit',
  boatsADay: 'Schiffe pro Tag, ',
  fastest: 'am schnellsten',
  lakesTitle: 'Schweizer Seen mit dem Schiff: Reiseführer — Lacus',
  lakesDescription:
    'Schifffahrt auf den zwölf Schweizer Seen: Schiffe, Anlegestellen, Fahrpläne, Pässe und Sonderfahrten jedes Sees und eine Suche für jede Fahrt.',
  lakesHeading: 'Schweizer Seen mit dem Schiff',
  lakesIntro:
    'Wohin die Schiffe fahren, wie lange eine Fahrt dauert, wann sie verkehren und welche Pässe gelten, See für See. Dann finden Sie Ihre Fahrt mit einer einzigen Suche.',
  statLakes: 'Seen',
  statPiers: 'Anlegestellen',
  statSearch: 'Suche für alle Seen',
  readGuide: 'Zum Reiseführer →',
  readGuideIn: (lake) => `${lake}: zum Reiseführer`,
  guideInFallback: 'Reiseführer auf Englisch →',
  guideSoon: 'Reiseführer folgt',
  piersOn: (lake) => `Stege am ${lake}`,
  piersOnText: 'Die Seite jedes Stegs zeigt, wohin seine Schiffe fahren, und jedes Schiff des Tages.',
};

const inSentence = (lake: string) => lakeInSentence(lake, 'fr');

const FR: Strings = {
  allLakes: 'Tous les lacs',
  planYourTrip: 'Planifier un trajet',
  planYourTripText: 'Chaque débarcadère et chaque bateau du lac, pour le jour de votre choix.',
  searchTrips: 'Rechercher des trajets',
  findYourTripOn: (lake) => `Trouvez votre trajet sur le ${inSentence(lake)}`,
  searchCardText: 'Deux débarcadères au choix, toute date de l’horaire, avec le bateau qui assure le trajet.',
  photo: 'Photo',
  alsoIn: 'Aussi en',
  colon: '\u00a0:',
  faqHeading: 'Questions fréquentes',
  tableFrom: 'De',
  tableTo: 'À',
  perDayPrefix: 'Bateaux par jour,',
  about: 'env. ',
  trip: 'Trajet',
  time: 'Durée',
  boatsADay: 'Bateaux par jour, ',
  fastest: 'le plus rapide',
  lakesTitle: 'Les lacs suisses en bateau\u00a0: guides — Lacus',
  lakesDescription:
    'Les bateaux des douze lacs suisses\u00a0: un guide par lac sur ses bateaux, débarcadères, horaires, abonnements et croisières spéciales, et une recherche pour chaque trajet.',
  lakesHeading: 'Les lacs suisses en bateau',
  lakesIntro:
    'Où vont les bateaux, combien de temps dure un trajet, quand ils circulent et quels abonnements sont valables, lac par lac. Puis trouvez votre trajet en une seule recherche.',
  statLakes: 'Lacs',
  statPiers: 'Débarcadères',
  statSearch: 'Recherche pour tous les lacs',
  readGuide: 'Lire le guide →',
  readGuideIn: (lake) => `${lake}\u00a0: lire le guide`,
  guideInFallback: 'Guide en anglais →',
  guideSoon: 'Guide à venir',
  piersOn: (lake) => `Débarcadères du ${inSentence(lake)}`,
  piersOnText: 'La page de chaque débarcadère montre où vont ses bateaux et chaque bateau du jour.',
};

const IT: Strings = {
  allLakes: 'Tutti i laghi',
  planYourTrip: 'Pianifica una corsa',
  planYourTripText: 'Ogni approdo e ogni battello del lago, per il giorno che scegli.',
  searchTrips: 'Cerca corse',
  findYourTripOn: (lake) => `Trova la tua corsa sul ${inSentence(lake)}`,
  searchCardText: 'Due approdi qualsiasi, qualsiasi data dell’orario, con il battello che effettua la corsa.',
  photo: 'Foto',
  alsoIn: 'Anche in',
  colon: ':',
  faqHeading: 'Domande frequenti',
  tableFrom: 'Da',
  tableTo: 'A',
  perDayPrefix: 'Battelli al giorno,',
  about: 'circa ',
  trip: 'Corsa',
  time: 'Durata',
  boatsADay: 'Battelli al giorno, ',
  fastest: 'la più veloce',
  lakesTitle: 'I laghi svizzeri in battello: guide — Lacus',
  lakesDescription:
    'I battelli dei dodici laghi svizzeri: approdi, orari, abbonamenti e crociere speciali di ogni lago, e una ricerca per ogni corsa.',
  lakesHeading: 'I laghi svizzeri in battello',
  lakesIntro:
    'Dove vanno i battelli, quanto dura una corsa, quando navigano e quali abbonamenti sono validi, lago per lago. Poi trova la tua corsa con una sola ricerca.',
  statLakes: 'Laghi',
  statPiers: 'Approdi',
  statSearch: 'Ricerca per tutti',
  readGuide: 'Leggi la guida →',
  readGuideIn: (lake) => `${lake}: leggi la guida`,
  guideInFallback: 'Guida in inglese →',
  guideSoon: 'Guida in arrivo',
  piersOn: (lake) => `Approdi del ${lakeInSentence(lake, 'it')}`,
  piersOnText: 'La pagina di ogni approdo mostra dove vanno i suoi battelli e ogni battello del giorno.',
};

// Swiss German, Lucerne dialect (Luzerndeutsch), informal "du" as written dialect is. A draft for a
// native Lucerner's review: spellings marked in guides/translations/gsw-review.md.
const GSW: Strings = {
  allLakes: 'Alli Seeä',
  planYourTrip: 'Fahrt plane',
  planYourTripText: 'Jede Steg und jedes Schiff ufem See, för de Tag, wo du wotsch.',
  searchTrips: 'Fahrte sueche',
  findYourTripOn: (lake) => `Find dini Fahrt ufem ${lake}`,
  searchCardText: 'Zwee Stege, wo du wotsch, jedes Datum im Fahrplan, mit em Schiff, wo fahrt.',
  photo: 'Foti',
  alsoIn: 'Au uf',
  colon: ':',
  faqHeading: 'Hüüfigi Froge',
  tableFrom: 'Vo',
  tableTo: 'Bis',
  perDayPrefix: 'Schiff pro Tag,',
  about: 'öppe ',
  trip: 'Fahrt',
  time: 'Fahrziit',
  boatsADay: 'Schiff pro Tag, ',
  fastest: 'am schnällschte',
  lakesTitle: 'Schwiizer Seeä mit em Schiff: Reisefüehrer — Lacus',
  lakesDescription:
    'Mit em Schiff uf de zwölf Schwiizer Seeä: Schiff, Stege, Fahrplän, Päss und Sonderfahrte vo jedem See und e Suechi för jedi Fahrt.',
  lakesHeading: 'Schwiizer Seeä mit em Schiff',
  lakesIntro:
    'Wo d Schiff fahred, wie lang e Fahrt goht, wenn s fahred und weli Päss gälted, See för See. Und denn dini Fahrt i eire Suechi finde.',
  statLakes: 'Seeä',
  statPiers: 'Stege',
  statSearch: 'Suechi för alli',
  readGuide: 'Zum Reisefüehrer →',
  readGuideIn: (lake) => `${lake}: zum Reisefüehrer`,
  guideInFallback: 'Reisefüehrer uf Hochdütsch →',
  guideSoon: 'Reisefüehrer chunnt bald',
  piersOn: (lake) => `Stege am ${lake}`,
  piersOnText: 'Uf de Siite vo jedem Steg gsehsch, wo siini Schiff hifahred, und jedes Schiff vom Tag.',
};

const STRINGS: Record<Lang, Strings> = { en: EN, de: DE, fr: FR, it: IT, gsw: GSW, ar: AR.strings, ja: JA.strings, zh: ZH.strings, hi: HI.strings };

export const stringsFor = (lang: Lang): Strings => STRINGS[lang];
