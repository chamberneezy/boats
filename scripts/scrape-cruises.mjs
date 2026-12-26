#!/usr/bin/env node
// Scrapes the special cruises (themed and event sailings: fondue boats, brunch cruises, crime
// dinners, New Year's Eve...) that operators list on their own websites but not in the public
// timetable, for the lakes whose operators publish no per-day boat deployments (unlike SGV and ZSG,
// whose cruises pipeline/cruises.ts finds as "deployed but not in the timetable").
//
// Usage:  node scripts/scrape-cruises.mjs [--dry-run] [--only bsg,lnm]
//
// One reader per operator, each reading the operator's public event pages (no booking or shop API):
//   bsg     Bielersee-Schifffahrts-Gesellschaft (Lake Biel, the Aare)   bielersee.ch/events
//   lnm     Navigation Lacs de Neuchâtel et Morat                       lnm.ch/Nos-croisieres
//   sgz     Schifffahrtsgesellschaft für den Zugersee                    zugersee-schifffahrt.ch
//   vlines  Vorarlberg Lines (Lake Constance, from Bregenz)              vorarlberg-lines.at
//   sgv     SGV (Lake Lucerne): names, prices and pages for the cruises found in its deployments
//                                                                         webshop.lakelucerne.ch
//   sbs     Schweizerische Bodensee-Schifffahrt (Lake Constance, Swiss shore)  bodensee-schiffe.ch
//   bls     BLS Schifffahrt (Lake Thun, Lake Brienz; each cruise names its lake)  bls-schiff.ch
//
// Output (machine-owned, never hand-edit): src/data/scraped/operator-cruises.json
//   { operators: { <id>: { source, fetchedAt, cruises: [{ id, url, title: { <lang>: text },
//     price?: { amount, currency }, departures: [{ date, from, depart, to, arrive, soldOut? }] }] } } }
// Pier names are the operator's own spelling; pipeline/cruises.ts resolves them to our piers and
// adds the English title from src/data/cruiseTitles.json, at publish time.
//
// Only separate sailings count. Meal packages sold on a regular timetable sailing (e.g. BSG's
// "Lunchpaket St. Petersinsel (Kurs 65)") are offers on a boat that's already in the timetable,
// not special cruises (owner, 2026-10-07), so they're never read here.
//
// Safety, per operator: if a reader finds no cruise at all, that's treated as the site having
// changed (they all list cruises year-round), its last good data is kept, and the run exits non-zero
// after writing whatever the other operators returned. Passed departures are dropped; the file is
// only rewritten when its content actually changed.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const OUT_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'scraped', 'operator-cruises.json');
const USER_AGENT = 'lacus-boat-schedule/0.1 (daily fetch)';
const REQUEST_DELAY_MS = 400;
const RETRIES = 3;

const todayZurich = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' }).format(new Date());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchText(url, init = {}) {
  let lastError;
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    try {
      const res = await fetch(url, { ...init, headers: { 'User-Agent': USER_AGENT, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status} for ${url}`), { status: res.status });
      const text = await res.text();
      await sleep(REQUEST_DELAY_MS);
      return text;
    } catch (error) {
      lastError = error;
      if (error.status === 404) break; // gone, not flaky: no point retrying
      await sleep(1000 * attempt);
    }
  }
  throw lastError;
}

// The named entities these sites use for accents and punctuation (French and German pages).
const ENTITIES = {
  nbsp: ' ', amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', laquo: '«', raquo: '»', bull: '•', hellip: '…', ndash: '–', mdash: '—',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', deg: '°', euro: '€', middot: '·', szlig: 'ß',
  eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë', agrave: 'à', acirc: 'â', auml: 'ä', ccedil: 'ç', icirc: 'î', iuml: 'ï',
  ocirc: 'ô', ouml: 'ö', ugrave: 'ù', ucirc: 'û', uuml: 'ü', Eacute: 'É', Egrave: 'È', Agrave: 'À', Ccedil: 'Ç', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü',
};
const decode = (s) =>
  s
    .replace(/&([a-zA-Z]+);/g, (m, name) => ENTITIES[name] ?? m)
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const ddmmyyyy = (d, m, y) => `${y.length === 2 ? `20${y}` : y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
const hhmm = (h, m) => `${h.padStart(2, '0')}:${m}`;
// "CHF 80.—", "80.–", "CHF 45.00" -> 80 / 45
const amount = (s) => {
  const m = /(\d+)(?:[.,](\d{2}))?/.exec(s);
  return m ? Number(`${m[1]}.${m[2] ?? '00'}`) : null;
};

// --- BSG ------------------------------------------------------------------------------------------
// Site rebuilt 2026-12-14: an event lives at /events/<category>/<slug> (themenfahrten, regionale-anlaesse).
// Its "Fahrtinformationen" list has the route kind, the departure pier, "HH:MM – HH:MM Uhr" and the
// price; a calendar per month marks each day it runs ("Durchführungsdatum"); "Nächste Daten" marks a
// sold-out day ("19:30 Uhr, ausgebucht"). Events return to their departure pier. A page without the
// list (the wine festivals: no boat of their own) is skipped, as before.
const BSG = 'https://www.bielersee.ch';
const GERMAN_MONTHS = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember'];
const germanDate = (day, month, year) => {
  const m = GERMAN_MONTHS.indexOf(month.toLowerCase());
  return m < 0 ? null : ddmmyyyy(day, String(m + 1), year);
};
async function readBsg() {
  const index = await fetchText(`${BSG}/events`);
  const paths = [...new Set([...index.matchAll(/href="(?:https:\/\/www\.bielersee\.ch)?(\/events\/[a-z0-9-]+\/[a-z0-9-]+)"/g)].map((m) => m[1]))];
  const cruises = [];
  for (const path of paths) {
    const url = `${BSG}${path}`;
    const slug = path.split('/').pop();
    // The index keeps linking an event for a while after its page is taken down (the Oktoberfest
    // boat, 2026-10-10): skip that event instead of failing the whole lake.
    const html = await fetchText(url).catch((error) => {
      if (error.status === 404) return null;
      throw error;
    });
    if (html === null) continue;
    const info = /id="fahrtinformationen-inhalt"[^>]*>(.*?)<\/dl>/s.exec(html)?.[1];
    if (!info) continue;
    const field = (name) => text(new RegExp(`<dt[^>]*>\\s*${name}\\s*</dt>\\s*<dd[^>]*>(.*?)</dd>`, 's').exec(info)?.[1] ?? '');
    const pier = field('Abfahrtsort');
    // The page's own text ("Ort und Zeit": "Abfahrt Biel um 19:00 Uhr", "Ankunft Biel um 22:00 Uhr";
    // the prices under "Preis") has what the list leaves out: most events give their times only there.
    const prose = /<div class="prose">(.*?)<\/div>/s.exec(html)?.[1] ?? '';
    const lines = decode(prose.replace(/<br\s*\/?>|<\/p>|<\/li>/g, '\n').replace(/<[^>]+>/g, ' ')).split('\n').map((l) => l.replace(/\s+/g, ' ').trim());
    const at = (word) => lines.map((l) => new RegExp(`^${word}\\b.*?(\\d{1,2})[:.](\\d{2})`).exec(l)).find(Boolean);
    const span = /(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/.exec(field('Zeit'));
    const [departs, arrives] = [at('Abfahrt'), at('Ankunft')];
    const time = span ?? (departs && arrives ? [null, departs[1], departs[2], arrives[1], arrives[2]] : null);
    const title = text(/<h1[^>]*>(.*?)<\/h1>/s.exec(html)?.[1] ?? '') || text(/<title>(.*?)<\/title>/s.exec(html)?.[1] ?? '').split('|')[0].trim();
    // The full fare: the first "CHF" line under "Preis(e)" in the text; the list's "ab CHF 44.50" is the
    // children's fare, so it is used only when it isn't a "from" price.
    const fareAt = lines.findIndex((l) => /^Preise?\b/.test(l));
    const fare = fareAt < 0 ? undefined : lines.slice(fareAt, fareAt + 4).find((l) => /CHF\s*\d/.test(l));
    const listed = field('Preis');
    const price = fare ? amount(fare.slice(fare.indexOf('CHF'))) : /^ab\b/i.test(listed) ? null : amount(listed);
    if (!pier || !time || !title) continue;
    const soldOut = new Set([...html.matchAll(/<li>\s*[^<]*?(\d{1,2})\.\s+(\p{L}+)\s+(\d{4})\s*<span[^>]*>[^<]*ausgebucht/gu)].map((m) => germanDate(m[1], m[2], m[3])));
    const dates = [...html.matchAll(/<caption[^>]*>\s*(\p{L}+)\s+(\d{4})\s*<\/caption>(.*?)<\/table>/gsu)].flatMap(([, month, year, table]) =>
      [...table.matchAll(/>\s*(\d{1,2})\s*<span class="sr-only">, Durchführungsdatum<\/span>/g)].map((m) => germanDate(m[1], month, year)));
    const departures = [...new Set(dates)].filter(Boolean).sort().map((date) =>
      ({ date, from: pier, depart: hhmm(time[1], time[2]), to: pier, arrive: hhmm(time[3], time[4]), ...(soldOut.has(date) ? { soldOut: true } : {}) }));
    // The page's own introduction: its first paragraph, or the text under the opening bold line
    // ("<strong>Buurebrunch Aare</strong><br>An Bord sorgt…<br><br>"); prices and the menu follow.
    const intro = /^\s*<p>(.*?)<\/p>/s.exec(prose)?.[1] ?? /^\s*<strong>.*?<\/strong>(.*?)(?:<br\s*\/?>\s*<br\s*\/?>|<strong>)/s.exec(prose)?.[1] ?? '';
    const description = text(intro);
    if (departures.length) cruises.push({ id: `bsg:${slug}`, url, title: { de: title }, ...(description ? { description: { de: description } } : {}), ...(price ? { price: { amount: price, currency: 'CHF' } } : {}), departures });
  }
  return { source: `${BSG}/events`, cruises };
}

// --- LNM ------------------------------------------------------------------------------------------
// The cruise list is loaded by the page itself (POST /Event/AjaxLoadEvents with the page's
// anti-forgery token and cookie, type "Cruise"); each cruise page then has an "Horaire" block
// ("Départ de Neuchâtel à 12h15", "Retour à Neuchâtel à 14h15" or "Arrivée à … à …") and the dates
// as "samedi 5 décembre 2026".
const LNM = 'https://www.lnm.ch';
const FRENCH_MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
async function readLnm() {
  const page = await fetch(`${LNM}/Nos-croisieres`, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(30_000) });
  const cookie = page.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const pageHtml = await page.text();
  const token = /__RequestVerificationToken:"([^"]+)"/.exec(pageHtml)?.[1];
  if (!token) throw new Error('no request token on the cruises page');
  const from = new Date();
  const to = new Date(from.getTime() + 400 * 86_400_000);
  const slugs = new Set();
  for (let offset = 0; offset < 200; ) {
    const body = new URLSearchParams({ __RequestVerificationToken: token, from: String(offset), type: 'Cruise', start: '', fromDate: from.toISOString(), toDate: to.toISOString() });
    const raw = await fetchText(`${LNM}/Event/AjaxLoadEvents`, { method: 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' }, body });
    const data = JSON.parse(raw);
    const found = [...String(data.events).matchAll(/href="(?:https:\/\/www\.lnm\.ch)?\/Evenement\/([^"#?]+)"/g)].map((m) => m[1]);
    const before = slugs.size;
    found.forEach((s) => slugs.add(s));
    if (String(data.moreEvents).toLowerCase() !== 'true' || slugs.size === before) break;
    offset = slugs.size;
  }
  const cruises = [];
  for (const slug of slugs) {
    const url = `${LNM}/Evenement/${slug}`;
    const html = decode(await fetchText(url));
    const schedule = text(/class="titleSmall">\s*Horaire\s*<\/div>(.*?)class="titleSmall\s*"/s.exec(html)?.[1] ?? '');
    // "Ce forfait « croisière + repas » est proposé sur la course régulière 113": a meal package on a
    // regular timetable sailing, not a separate cruise (owner, 2026-10-07: leave those out).
    if (/course r[ée]guli[èe]re/i.test(schedule)) continue;
    const dep = /Départ de (.+?) à (\d{1,2})h(\d{2})/.exec(schedule);
    const arr = /(?:Retour|Arrivée) (?:à|au|en) (.+?) à (\d{1,2})h(\d{2})/.exec(schedule);
    const title = text(/<div class="titleBig">(.*?)<\/div>/s.exec(html)?.[1] ?? '');
    const price = amount(/Forfait adulte\s*:?\s*<\/strong>\s*CHF\s*([\d.,]+)/.exec(html)?.[1] ?? '');
    if (!dep || !arr || !title) continue;
    const departures = [...html.matchAll(/<span class="date">\s*\S+ (\d{1,2}) (\S+) (\d{4})\s*<\/span>/g)].flatMap(([, d, month, y]) => {
      const m = FRENCH_MONTHS.indexOf(month.toLowerCase());
      if (m < 0) return [];
      return [{ date: ddmmyyyy(d, String(m + 1), y), from: dep[1].trim(), depart: hhmm(dep[2], dep[3]), to: arr[1].trim(), arrive: hhmm(arr[2], arr[3]) }];
    });
    // The page's own introduction: the prose paragraphs of its text before the first "⚓⚓⚓" divider,
    // without a heading that is only bold text ("Les dimanches au loin"); prices, the package's terms
    // and the contact details follow the divider.
    const intro = [];
    for (const [, part] of (/<div class="content">(.*?)<div class="titleSmall">/s.exec(html)?.[1] ?? '').matchAll(/<div>(.*?)<\/div>/gs)) {
      if (/⚓|Forfait/.test(part)) break;
      const line = text(part);
      if (line && !/^\s*<strong>.*<\/strong>(\s*<br\s*\/?>)*\s*$/s.test(part)) intro.push(line);
    }
    const description = intro.join('\n\n');
    if (departures.length) cruises.push({ id: `lnm:${slug}`, url, title: { fr: title }, ...(description ? { description: { fr: description } } : {}), ...(price ? { price: { amount: price, currency: 'CHF' } } : {}), departures });
  }
  return { source: `${LNM}/Nos-croisieres`, cruises };
}

// --- SGZ ------------------------------------------------------------------------------------------
// Read in English (the site has full English pages). Each experience lists its bookable departures
// as rows: <a href="booking" data-offer-date="2026-10-31"> "From 19:00 Zug Bahnhofsteg" "To 22:10
// Zug Schützenmatt" plus availability. Experiences served on a regular timetable boat (breakfast,
// lunch, apéro on the scheduled ship) list rows too; pipeline/cruises.ts drops those because a
// public sailing leaves that pier at that minute.
const SGZ = 'https://www.zugersee-schifffahrt.ch';
async function readSgz() {
  const listUrl = `${SGZ}/en/experiences/all-experiences-and-events/`;
  const index = await fetchText(listUrl);
  const paths = [...new Set([...index.matchAll(/href="(\/en\/experiences\/all-experiences-and-events\/experience\/[a-z0-9-]+\/)"/g)].map((m) => m[1]))];
  const cruises = [];
  for (const p of paths) {
    const url = `${SGZ}${p}`;
    const html = await fetchText(url);
    const title = [...html.matchAll(/<h1[^>]*>(.*?)<\/h1>/gs)].map((m) => text(m[1])).filter((h) => h && !/Browser/i.test(h)).pop();
    const details = text(/<small>\s*Offer details\s*<\/small>.*?<div class="ce-bodytext">(.*?)<\/div>/s.exec(html)?.[1] ?? '');
    const price = amount(/CHF\s*([\d.,]+)/.exec(text(/<small>[^<]*price[^<]*<\/small>(.*?)<\/div>\s*<\/div>/is.exec(html)?.[1] ?? ''))?.[1] ?? '');
    const departures = [...html.matchAll(/<a href="([^"]+)"[^>]*data-offer-date="(\d{4}-\d{2}-\d{2})"[^>]*>(.*?)<\/a>/gs)].flatMap(([, booking, date, row]) => {
      const r = text(row);
      const from = /From (\d{1,2}):(\d{2}) (.+?)\s+To /.exec(r);
      const to = /To (\d{1,2}):(\d{2}) (.+?)\s+(?:Seats|A few|Fully|Sold|No seats|Waiting|On request|$)/.exec(r);
      if (!from || !to) return [];
      return [{ date, from: from[3].trim(), depart: hhmm(from[1], from[2]), to: to[3].trim(), arrive: hhmm(to[1], to[2]), booking: decode(booking), ...(/fully booked|sold out|no seats/i.test(r) ? { soldOut: true } : {}) }];
    });
    if (title && departures.length) {
      const slug = p.split('/').filter(Boolean).pop();
      cruises.push({ id: `sgz:${slug}`, url, title: { en: title }, ...(details ? { description: { en: details } } : {}), ...(price ? { price: { amount: price, currency: 'CHF' } } : {}), departures });
    }
  }
  return { source: listUrl, cruises };
}

// --- Vorarlberg Lines -----------------------------------------------------------------------------
// The cruise list pages build themselves with JavaScript, so the cruises come from the site map
// (English pages, /en/cruises/<category>/<slug>). Title from the English page; the route from the
// German page's "Zeitplan" block, which lists every boarding and arrival ("ab Hafen Lindau 18.50
// Uhr", "ab Hafen Bregenz 19.40 Uhr", "an Lindau 21.55 Uhr", "an Bregenz 22.30 Uhr"); the dates and
// first departure from the booking menu ("21.11.2026 18:50"), shifting the route when a date's first
// departure differs from the text's.
const VL = 'https://www.vorarlberg-lines.at';
// The booking links' harbour ids, read off cruises whose pier the text does name.
const HARBOURS = { 1: 'Bregenz', 2: 'Lindau', 12: 'Konstanz' };
async function readVlines() {
  const sitemap = await fetchText(`${VL}/sitemap.xml`);
  const pages = [...new Set([...sitemap.matchAll(/<loc>(https:\/\/www\.vorarlberg-lines\.at\/en\/cruises\/[a-z0-9-]+\/[a-z0-9-]+)<\/loc>/g)].map((m) => m[1]))];
  const minutes = (h, m) => Number(h) * 60 + Number(m);
  const clock = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
  const cruises = [];
  for (const url of pages) {
    const en = await fetchText(url);
    const options = [...en.matchAll(/<option value="https:\/\/shop\.vlb\.today[^"]*"([^>]*)>\s*(\d{2})\.(\d{2})\.(\d{4})\s+(\d{1,2}):(\d{2})/g)];
    if (!options.length) continue; // no bookable date: past or not on sale
    const title = text(/<title>(.*?)<\/title>/s.exec(en)?.[1] ?? '').replace(/\s*\|\s*Vorarlberg Lines\s*$/, '');
    const dePath = /href="(?:https:\/\/www\.vorarlberg-lines\.at)?(\/de\/eventfahrten\/[a-z0-9-]+\/[a-z0-9-]+)"/.exec(en)?.[1];
    if (!title || !dePath) continue;
    const de = decode(await fetchText(`${VL}${dePath}`));
    const plan = text(/Zeitplan und Preise(.*?)widget-timetable/s.exec(de)?.[1] ?? '');
    // "ab Hafen Bregenz 20.00 Uhr" / "an Hafen Bregenz 01.30 Uhr"; the pier can be missing ("ab Hafen
    // 20.00 Uhr" with "ab Hafen Konstanz" written elsewhere, or only in the booking link's harbour id).
    // "Boarding ab 19.00" and "Einlass" are when doors open, not sailings.
    const harbour = HARBOURS[/hafen_id=(\d+)/.exec(options[0][0])?.[1]];
    const namedStart = /ab Hafen ([A-ZÄÖÜ][\p{L}-]+)(?! ?\d)/u.exec(plan)?.[1];
    const events = [...plan.matchAll(/(\S*)\s\b(ab|an) (?:Hafen )?(?:([A-ZÄÖÜ][\p{L}-]+) )?(\d{1,2})[.:](\d{2})/gu)]
      // "Boarding ab 19.00" names no pier; "…beim Einlass / ab Hafen Bregenz 18.30" does and is a sailing.
      .filter(([, before, , pier]) => pier || !/Boarding|Einlass/i.test(before))
      .map(([, , kind, pier, h, m]) => ({ kind, pier: pier && pier !== 'Hafen' && pier !== 'Uhr' ? pier : null, min: minutes(h, m) }));
    const boardings = events.filter((e) => e.kind === 'ab');
    if (!boardings.length || events.length < 2) continue;
    const homePier = boardings.find((e) => e.pier)?.pier ?? namedStart ?? harbour;
    if (!homePier) continue;
    events.forEach((e) => (e.pier ??= homePier));
    // The route starts at the first boarding; any time before it is past midnight.
    const start = Math.min(...boardings.map((e) => e.min));
    const route = events.map((e) => ({ ...e, min: e.min < start ? e.min + 1440 : e.min })).sort((a, b) => a.min - b.min);
    const first = route[0];
    const last = route[route.length - 1];
    const departures = options.map(([, attrs, d, mo, y, h, mi]) => {
      const shift = minutes(h, mi) - first.min;
      const soldOut = /data-no-capacity="[^"]+"/.test(attrs);
      return { date: `${y}-${mo}-${d}`, from: first.pier, depart: clock(first.min + shift), to: last.pier, arrive: clock(last.min + shift), stops: route.map((e) => ({ pier: e.pier, time: clock(e.min + shift) })), ...(soldOut ? { soldOut: true } : {}) };
    });
    const price = amount(/Adults?:?\s*€\s*([\d.,]+)/.exec(text(en))?.[1] ?? '');
    // The page's own introduction: the first paragraph of its first text block ("Immerse yourself in
    // stunning views of Lake Constance as you…"); the menu and the price list follow in later paragraphs.
    const block = /class="textblock-description[^"]*">(.*?)<\/div>/s.exec(en)?.[1] ?? '';
    const description = [...block.matchAll(/<p[^>]*>(.*?)(?=<p[\s>]|<\/p>|$)/gs)].map((m) => text(m[1])).find((p) => p.length >= 40);
    const slug = url.split('/').pop();
    cruises.push({ id: `vlines:${slug}`, url, title: { en: title }, ...(description ? { description: { en: description } } : {}), ...(price ? { price: { amount: price, currency: 'EUR' } } : {}), departures });
  }
  return { source: `${VL}/en/cruises`, cruises };
}

// --- SGV ------------------------------------------------------------------------------------------
// The webshop's English cruise pages, exactly as its site map lists them (/en/stories/<slug>). Its
// robots.txt asks tools to stay out of /stories/details/*, /map/*, /graphql and any URL with a query,
// so this reads only the listed pages, as plain HTML (server-rendered). Each boat cruise has
// "Date: Every Friday from 20 November to 18 December 2026" (or "Thursday, 31 December 2026"),
// "Departure from Lucerne 19:20 h", "Arrival in Lucerne 21:45 h" and the price. Pages with no boat
// timetable (train tours, Rigi, group bookings) yield no departures and are skipped. A recurrence
// with no end date ("Every Sunday") gives no dates of its own: pipeline/cruises.ts only uses it to
// name the deployments it matches.
const SGV_SHOP = 'https://webshop.lakelucerne.ch';
const ENGLISH_MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
// SGV's English page names -> the pier names in the timetable.
const SGV_PIERS = { Lucerne: 'Luzern', Küssnacht: 'Küssnacht am Rigi', 'Küssnacht am Rigi': 'Küssnacht am Rigi', Flüelen: 'Flüelen', Weggis: 'Weggis', Vitznau: 'Vitznau', Brunnen: 'Brunnen' };
const isoOf = (d) => d.toISOString().slice(0, 10);
function englishDate(text, fallbackYear) {
  const m = /(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December)(?: (\d{4}))?/i.exec(text);
  if (!m) return null;
  const year = Number(m[3] ?? fallbackYear);
  return new Date(Date.UTC(year, ENGLISH_MONTHS.indexOf(m[2].toLowerCase()), Number(m[1])));
}
/** "Every Friday from 23 October 2026 to 19 March 2027 Except: 25 December, 1 January 2027" -> ISO dates. */
export function sgvDates(expr) {
  // "Wednesday, 14 October 2026 | Fully booked Wednesday, 11 November 2026 | Fully booked Wednesday, 6 January 2027"
  const singles = [...expr.matchAll(/(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), (\d{1,2} \w+ \d{4})/gi)];
  if (singles.length && !/^\s*Every/i.test(expr)) {
    const soldOut = [];
    const dates = singles.map((m, i) => {
      const after = expr.slice(m.index + m[0].length, singles[i + 1]?.index ?? expr.length);
      const iso = isoOf(englishDate(m[1]));
      if (/fully booked|sold out/i.test(after)) soldOut.push(iso);
      return iso;
    });
    return { dates, recurring: null, soldOut };
  }
  const every = /Every (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)(?: from (\d{1,2} \w+(?: \d{4})?) to (\d{1,2} \w+ \d{4}))?/i.exec(expr);
  if (!every) return { dates: [], recurring: null, soldOut: [] };
  const weekday = WEEKDAYS.indexOf(every[1].toLowerCase());
  if (!every[2]) return { dates: [], recurring: weekday, soldOut: [] }; // open-ended: names deployments only
  const end = englishDate(every[3]);
  let start = englishDate(every[2], end.getUTCFullYear());
  if (start > end) start = englishDate(every[2], end.getUTCFullYear() - 1);
  const rest = expr.slice(every.index + every[0].length);
  const except = /Excep(?:t|ting)[:\s]+(.*?)(?:Includ|$)/i.exec(rest)?.[1] ?? /\(except ([^)]*)\)/i.exec(rest)?.[1] ?? '';
  // A date without a year ("25 December") takes the year that puts it inside the range.
  const inRange = (s) => {
    const d = englishDate(s, end.getUTCFullYear());
    if (d && d > end) d.setUTCFullYear(d.getUTCFullYear() - 1);
    return d && d >= start && d <= end ? d : null;
  };
  const skip = new Set([...except.matchAll(/\d{1,2} \w+(?: \d{4})?/g)].map((m) => inRange(m[0])).filter(Boolean).map(isoOf));
  const add = [...(/Includ(?:ing|es)[:\s]+(.*)$/i.exec(rest)?.[1] ?? '').matchAll(/\d{1,2} \w+(?: \d{4})?/g)].map((m) => inRange(m[0])).filter(Boolean).map(isoOf);
  const dates = [];
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) if (d.getUTCDay() === weekday && !skip.has(isoOf(d))) dates.push(isoOf(d));
  // A dated range names its own dates only; it is no open-ended weekday template.
  return { dates: [...new Set([...dates, ...add])].sort(), recurring: null, soldOut: [] };
}
async function readSgv() {
  const sitemap = await fetchText(`${SGV_SHOP}/sitemap.xml`);
  // The cruise stories, plus the family boat products (Fairy tale ship, Craft ship): only slugs that
  // name a boat, so day tickets, passes and mountain or wellness packages are never even fetched.
  const pages = [
    ...new Set([
      ...[...sitemap.matchAll(/<loc>(https:\/\/webshop\.lakelucerne\.ch\/en\/stories\/[a-z0-9-]+)<\/loc>/g)].map((m) => m[1]),
      ...[...sitemap.matchAll(/<loc>(https:\/\/webshop\.lakelucerne\.ch\/en\/products\/[a-z0-9-]*(?:ship|steamer|steamboat)[a-z0-9-]*)<\/loc>/g)].map((m) => m[1]),
    ]),
  ];
  const cruises = [];
  for (const url of pages) {
    const html = await fetchText(url);
    const body = text(html.replace(/<script.*?<\/script>|<style.*?<\/style>/gs, ''));
    const title = text(/<h1[^>]*>(.*?)<\/h1>/s.exec(html)?.[1] ?? '');
    // "Departure from Lucerne 19:20 h" / "Lucerne from 19:20 h"; "Arrival in Lucerne 21:45 h" / "Lucerne arrival 21:45 h".
    const PIER = '([A-ZÄÖÜ][\\p{L}-]+(?: am Rigi)?)';
    // The short "Lucerne from 19:20" form only counts for a known pier ("Transport from 18:00" is not one).
    const KNOWN = `(${Object.keys(SGV_PIERS).join('|')})`;
    const deps = [...body.matchAll(new RegExp(`(?:Departure (?:from |in )?${PIER} |${KNOWN} from )(\\d{1,2})[:.](\\d{2})`, 'gu'))].map((m) => [m[0], m[1] ?? m[2], m[3], m[4]]);
    const arrs = [...body.matchAll(new RegExp(`(?:Arrival (?:in |at )?${PIER} |${KNOWN} arrival )(\\d{1,2})[:.](\\d{2})`, 'gu'))].map((m) => [m[0], m[1] ?? m[2], m[3], m[4]]);
    if (!title || !deps.length || !arrs.length) continue; // no boat timetable on this page
    const pier = (name) => SGV_PIERS[name] ?? name;
    // "Departure from Lucerne 19:12 / 19:30" on some pages are alternative times, not two stops.
    const boardings = deps.filter((m, i) => i === 0 || pier(m[1]) !== pier(deps[i - 1][1]));
    const stops = [...boardings.map((m) => ({ pier: pier(m[1]), time: hhmm(m[2], m[3]) })), { pier: pier(arrs[arrs.length - 1][1]), time: hhmm(arrs[arrs.length - 1][2], arrs[arrs.length - 1][3]) }];
    const dateExpr = /Dates?\s?: (.*?)(?: Duration| Pier| Timetable| Time:| Package| Price)/.exec(body)?.[1] ?? '';
    const { dates, recurring, soldOut } = sgvDates(dateExpr);
    if (!dates.length && recurring === null) continue; // "Daily" (a package on scheduled boats) or not announced
    const description = decode(/<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '').trim();
    const price = amount(/(?:price|Adults?)[^C]{0,40}CHF ?([\d.]+)/i.exec(body)?.[1] ?? /CHF ?([\d.]+)/.exec(body)?.[1] ?? '');
    const slug = url.split('/').pop();
    const mk = (date) => ({ date, from: stops[0].pier, depart: stops[0].time, to: stops[stops.length - 1].pier, arrive: stops[stops.length - 1].time, stops, ...(soldOut.includes(date) ? { soldOut: true } : {}) });
    cruises.push({
      id: `sgv:${slug}`,
      url,
      title: { en: title },
      ...(description ? { description: { en: description } } : {}),
      ...(price ? { price: { amount: price, currency: 'CHF' } } : {}),
      ...(recurring !== null ? { weekday: recurring, template: mk('') } : {}),
      departures: dates.map(mk),
    });
  }
  return { source: `${SGV_SHOP}/en/`, cruises };
}

// --- SBS ------------------------------------------------------------------------------------------
// sbsag.ch redirects to bodensee-schiffe.ch (WordPress; robots.txt only disallows /wp-admin/). The
// "Erlebnisfahrten" index lists every experience as a server-rendered link
// (/erlebnisfahrten/<slug>/, the same ten as the site map's travel-sitemap.xml). Each experience
// page has, under its "Ablauf" toggle, one or more plain HTML tables: a header row (Datum,
// Einstieg | Liegen im Hafen | Hafen, Abfahrt, Ankunft) and one row per date. The pier is written in
// one of four places, tried in this order: a "Hafen" column (one line per pier: Filati's knitting
// boat boards in Romanshorn 13.00 and Arbon 13.30), "ab Romanshorn" under the date, the time itself
// ("19.30 Uhr Rorschach", Latinoboat), the line above the table ("MS ST.GALLEN ab Romanshorn:",
// the New Year's Eve boats) - and only when none does, the page's "Tickets direkt buchen" block if it
// names exactly one pier ("ab Romanshorn", Fajita and Burger boats). Boats return to their boarding
// pier unless the arrival names another. "Bereits ausgebucht" under a date marks it sold out.
// A page whose programme rides a regular "Kursschiff" (Erlebnisrundfahrt Ostschweiz: lunch on the
// 11.25 scheduled boat from Rorschach, then a train) is a meal package on a timetable sailing, not
// a special cruise, and is skipped. Pages without such a table give nothing (never guessed).
// The site's event calendar (Travelmanager plugin, /eventkalender/) lists the same sailings with
// departure time only (no arrival), so it isn't read; checked equal to the pages on 2026-12-26.
// German only (the site has no other language).
const SBS = 'https://www.bodensee-schiffe.ch';
// "Fr, 6. November 2026", "Sa, 26. Sept. 2026", "So, 09. Mai 2027", "31. Dezember 2026".
const sbsDate = (s) => {
  const m = /(\d{1,2})\.\s*([A-Za-zÄÖÜäöü]+)\.?\s+(\d{4})/.exec(s);
  if (!m) return null;
  const month = GERMAN_MONTHS.findIndex((name) => name.startsWith(m[2].toLowerCase().slice(0, 3)));
  return month < 0 ? null : ddmmyyyy(m[1], String(month + 1), m[3]);
};
// "ab Romanshorn" (a pier: capitalised; "ab 19.00 Uhr" is boarding time, not a pier).
const PIER_AFTER_AB = /\bab ([A-ZÄÖÜ][\p{L}-]+)/u;
// A cell's lines: <br>, and the editor's "</p> <p>" inside a cell.
const lines = (cell) => cell.split(/<br\s*\/?>|<\/?p(?:\s[^>]*)?>/).map(text).filter(Boolean);
// "19.30 Uhr", "ca. 02.15 Uhr", "19.30 Uhr Rorschach" -> { time, pier? }
const timeOf = (line) => {
  const m = /(\d{1,2})[.:](\d{2})\s*Uhr\s*([A-ZÄÖÜ][\p{L}-]+)?/u.exec(line);
  return m ? { time: hhmm(m[1], m[2]), pier: m[3] ?? null } : null;
};
// "MS ST.GALLEN", "MS St. Gallen", "MS SÄNTIS" -> one key.
const boatKey = (s) => (s ? s.toLowerCase().replace(/[^\p{L}]/gu, '') : null);

async function readSbs() {
  const listUrl = `${SBS}/erlebnisfahrten/`;
  const index = await fetchText(listUrl);
  const slugs = [...new Set([...index.matchAll(/href="(?:https:\/\/www\.bodensee-schiffe\.ch)?\/erlebnisfahrten\/([a-z0-9-]+)\/"/g)].map((m) => m[1]))].filter((s) => s !== 'feed');
  const cruises = [];
  for (const slug of slugs) {
    const url = `${SBS}/erlebnisfahrten/${slug}/`;
    const html = await fetchText(url).catch((error) => {
      if (error.status === 404) return null;
      throw error;
    });
    if (html === null) continue;
    const title = text(/<h1[^>]*>(.*?)<\/h1>/s.exec(html)?.[1] ?? '');
    const start = html.indexOf('>Ablauf<');
    if (!title || start < 0) continue;
    const ends = ['>Gastronomie<', 'Tickets direkt buchen', 'Kundenstimmen'].map((s) => html.indexOf(s, start)).filter((i) => i > 0);
    const ablauf = html.slice(start, Math.min(...ends, html.length));
    // A programme on a regular timetable boat ("Abfahrt mit dem Kursschiff ab Rorschach") is a package
    // sold on a public sailing, not a special cruise (owner, 2026-10-07).
    if (/Kursschiff/i.test(text(ablauf))) continue;

    // "Tickets direkt buchen": [boat] "ab <pier>" then the shop link, per boarding option.
    const bookingAt = html.indexOf('Tickets direkt buchen');
    const bookingHtml = bookingAt < 0 ? '' : html.slice(bookingAt, html.indexOf('Kundenstimmen', bookingAt) > 0 ? html.indexOf('Kundenstimmen', bookingAt) : bookingAt + 20_000);
    const bookings = [];
    let boat = null;
    let pier = null;
    for (const [, href, chunk] of bookingHtml.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*>|<[^>]*>|([^<]+)/g)) {
      if (href !== undefined) {
        if (/^https:\/\/ticket\.sbsag\.ch\//.test(decode(href)) && pier) bookings.push({ boat: boatKey(boat), pier, url: decode(href) });
        continue;
      }
      if (chunk === undefined) continue;
      const t = text(chunk);
      if (/^MS\s/.test(t)) boat = t;
      const ab = PIER_AFTER_AB.exec(t);
      if (ab) pier = ab[1];
    }
    const bookingPiers = [...new Set(bookings.map((b) => b.pier))];
    const bookingFor = (boatName, from) => {
      const matches = bookings.filter((b) => b.pier === from && (!boatName || !b.boat || b.boat === boatKey(boatName)));
      return matches.length === 1 ? matches[0].url : undefined;
    };

    // The adult fare per boat ("MS ST. GALLEN ab Romanshorn: … CHF 199.- Erwachsene"), else the page's.
    const preiseAt = html.indexOf('>Preise<');
    const preise = preiseAt < 0 ? '' : text(html.slice(preiseAt, start));
    const adult = (s) => amount(/CHF\s*(\d+(?:[.,]\d{2})?)(?:(?!CHF).)*?Erwachsene/s.exec(s)?.[1] ?? '');
    const boatPrices = new Map();
    const heads = [...preise.matchAll(/(MS [^:]*?) ab [\p{L}-]+:/gu)];
    heads.forEach((m, i) => boatPrices.set(boatKey(m[1]), adult(preise.slice(m.index, heads[i + 1]?.index ?? preise.length))));
    const pagePrice = adult(preise) ?? amount(/<\/h1>.*?CHF\s*([\d.,]+)/s.exec(html)?.[1] ?? '');

    // The page's own introduction: its first real paragraph (the short bold lines above it,
    // "Winterabend. Fondue. See.", are headings; a bold lead sentence counts).
    const introHtml = html.slice(html.indexOf('</h1>'), html.indexOf('Fahrtinformationen'));
    const description = [...introHtml.matchAll(/<p(?:\s[^>]*)?>(.*?)<\/p>/gs)]
      .map(([, p]) => text(p))
      .find((p) => p.length >= 40);

    // Departures, grouped by boat when the tables are headed by one (the New Year's Eve boats).
    const groups = new Map();
    let previousEnd = 0;
    for (const table of ablauf.matchAll(/<table[^>]*>(.*?)<\/table>/gs)) {
      const heading = text(ablauf.slice(previousEnd, table.index));
      previousEnd = table.index + table[0].length;
      const headBoat = /(MS [^:]*?) ab [\p{L}-]+:/u.exec(heading)?.[1] ?? null;
      const headPier = /\bab ([A-ZÄÖÜ][\p{L}-]+):/u.exec(heading)?.[1] ?? null;
      const rows = [...table[1].matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)].map(([, row]) => [...row.matchAll(/<td[^>]*>(.*?)<\/td>/gs)].map(([, cell]) => cell));
      if (rows.length < 2) continue;
      const header = rows[0].map((c) => text(c).toLowerCase());
      const col = (re) => header.findIndex((h) => re.test(h));
      const [cDate, cPier, cDep, cArr] = [col(/^dat(um|en)$/), col(/^hafen$/), col(/^abfahrt/), col(/^ankunft/)];
      if (cDate < 0 || cDep < 0 || cArr < 0) continue;
      for (const row of rows.slice(1)) {
        const date = sbsDate(text(row[cDate] ?? ''));
        if (!date) continue;
        const soldOut = /ausgebucht/i.test(text(row.join(' ')));
        const deps = lines(row[cDep] ?? '').map(timeOf).filter(Boolean);
        const arrs = lines(row[cArr] ?? '').map(timeOf).filter(Boolean);
        if (!deps.length || deps.length !== arrs.length) continue;
        const columnPiers = cPier < 0 ? [] : lines(row[cPier] ?? '');
        const cellPier = row.map((c) => PIER_AFTER_AB.exec(text(c))?.[1]).find(Boolean);
        deps.forEach((dep, i) => {
          const from =
            (columnPiers.length === deps.length ? columnPiers[i] : columnPiers.length === 1 ? columnPiers[0] : null) ??
            dep.pier ??
            cellPier ??
            headPier ??
            (bookingPiers.length === 1 ? bookingPiers[0] : null);
          if (!from) return; // no pier on the page: leave it out
          const to = arrs[i].pier ?? from;
          const booking = bookingFor(headBoat, from);
          const key = boatKey(headBoat) ?? '';
          if (!groups.has(key)) groups.set(key, { boat: headBoat, departures: [] });
          groups.get(key).departures.push({ date, from, depart: dep.time, to, arrive: arrs[i].time, ...(soldOut ? { soldOut: true } : {}), ...(booking ? { booking } : {}) });
        });
      }
    }
    const split = groups.size > 1;
    for (const [key, { boat: boatName, departures }] of groups) {
      if (!departures.length) continue;
      const price = (split ? boatPrices.get(key) : null) ?? (split ? null : pagePrice);
      const suffix = split && boatName ? `:${boatName.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}` : '';
      departures.sort((a, b) => (a.date + a.depart).localeCompare(b.date + b.depart));
      cruises.push({ id: `sbs:${slug}${suffix}`, url, title: { de: title }, ...(description ? { description: { de: description } } : {}), ...(price ? { price: { amount: price, currency: 'CHF' } } : {}), departures });
    }
  }
  return { source: listUrl, cruises };
}

// --- BLS ----------------------------------------------------------------------------------------
// BLS Schifffahrt AG (Lake Thun, Lake Brienz): special cruises from the operator's own site,
// www.bls-schiff.ch (a Drupal site, separate from bls.ch; robots.txt allows /de/, /en/, /fr/ pages).
//
// Source: the site map (https://www.bls-schiff.ch/sitemap.xml) lists every "Schiffserlebnis" page,
// /de/schiffserlebnisse/<slug>, with its English and French versions as hreflang alternates. (The
// listing page /de/schiffserlebnisse hides offers that are out of season, so the site map is used.)
// Each page is one offer node, `<div class="node node--type-offer node--view-mode-full lake-thun">`
// (the class is lake-thun or lake-brienz: the same ids as ours). Its "Fahrplan" box is a real table:
//   <caption>Jeden Samstag vom 14. November bis 19. Dezember 2026 und vom 16. Januar bis 27. Februar 2027</caption>
//   <tr><td>Türöffnung</td><td>18.55 Uhr</td></tr>
//   <tr><td>Thun ab</td><td>19.10 Uhr</td></tr>
//   <tr><td>Thun an</td><td>21.20 Uhr</td></tr>
// A few pages give their dates under "Verfügbarkeit" instead (field-offer-dates-text, "Freitag,
// 29. Januar 2027<br>..."); sold-out days are <time datetime> items in field-offer-soldouts, and a
// fully booked offer says so in field-offer-soldout-text ("... ist ausgebucht").
//
// Left out (owner's rule: separate sailings only):
//  - a schedule box whose note says the offer rides a regular timetable boat ("Halt an allen
//    Stationen gemäss Fahrplan (Kurs 125/126)", "Kurse 109/110"): breakfast, afternoon tea, the
//    Sunday brunch, business lunch, games and knitting days are meals sold on scheduled boats;
//  - "Daten Sommer 2027 folgen" and other boxes without a date: no date is ever invented;
//  - pages with no pier/time table (combined tickets, shipyard tours, lakeside walks, the moored
//    restaurant ships' talks and play afternoons).
// Pier names are the page's own (they are the timetable's short names: "Thun", "Interlaken Ost");
// a row label that is not a known pier ("Türöffnung ab", "Nachtessen ab") is not a stop.
//
// Each cruise carries `lake` (lake-thun / lake-brienz) from the page, because BLS runs two lakes
// whose piers don't overlap: pipeline/cruises.ts must only add a cruise to its own lake.
// One request at a time, counted (at most BLS_MAX_REQUESTS a run); a refusal (403/406/429: a bot
// check or a block) is never retried or worked around.
const BLS_MAX_REQUESTS = 60;
let requests = 0;
async function blsFetch(url) {
  let lastError;
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    try {
      requests++;
      const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status} for ${url}`), { status: res.status });
      const body = await res.text();
      await sleep(REQUEST_DELAY_MS);
      return body;
    } catch (error) {
      lastError = error;
      if ([403, 404, 406, 429].includes(error.status)) break;
      await sleep(1000 * attempt);
    }
  }
  throw lastError;
}
const BLS = 'https://www.bls-schiff.ch';
// Every pier of our Lake Thun and Lake Brienz lists, as BLS writes them (the timetable's short names).
const BLS_PIERS = new Set([
  'Thun', 'Hünibach', 'Hilterfingen', 'Oberhofen am Thunersee', 'Gunten', 'Merligen', 'Beatenbucht', 'Beatushöhlen-Sundlauenen',
  'Neuhaus (Unterseen)', 'Interlaken West', 'Leissigen', 'Faulensee', 'Spiez', 'Einigen', 'Gwatt Deltapark',
  'Interlaken Ost', 'Bönigen', 'Ringgenberg', 'Niederried', 'Oberried am Brienzersee', 'Brienz', 'Giessbach', 'Iseltwald',
]);
// Pages that are never a sailing of their own (combined tickets, shipyard tours, walks, talks on a
// moored ship): not even fetched, to keep the run small.
const NOT_A_SAILING = /^kombiticket-|werftfuehrung|uferweg|reisevortraege|fruehlings-aktion|spiel-nachmittage/;

// JavaScript's getUTCDay numbering.
const GERMAN_WEEKDAYS = { sonntag: 0, montag: 1, dienstag: 2, mittwoch: 3, donnerstag: 4, freitag: 5, samstag: 6 };
const WD = '(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)';

/**
 * The dates a German date line names. Handles, as BLS writes them:
 *   "Donnerstag, 31. Dezember 2026", "Sonntag, 1. und 8. November 2026", "Freitag, 16. + 23. Oktober 2026",
 *   "Mittwoch, 7. Oktober + Samstag, 17. Oktober 2026", "Sonntag, 25. April + 15. August 2027",
 *   "Jeden Samstag vom 14. November bis 19. Dezember 2026 und vom 16. Januar bis 27. Februar 2027",
 *   "Jeden Dienstag, Mittwoch & Donnerstag vom 13. Oktober bis 3. Dezember 2026",
 *   "Dienstag bis Samstag vom 9. Mai bis 19. September 2026", "28. März bis 14. November 2026" (daily),
 *   "Donnerstag, 29. Oktober bis Samstag, 31. Oktober 2026" (daily).
 * A line without a full date ("Daten Sommer 2027 folgen", "Ganzjährig") gives none.
 * `singlesOnly`: ranges are ignored (for the free-text "Verfügbarkeit" box, where a range may be a
 * season rather than sailing days).
 */
function germanDates(expr, { singlesOnly = false } = {}) {
  let s = decode(expr).replace(/\s+/g, ' ');
  let weekdays = null;
  const span = new RegExp(`${WD} bis ${WD} vom`, 'i').exec(s);
  const every = new RegExp(`(?:Jeden|jeweils am) ${WD}((?:\\s*(?:,|&|und)\\s*${WD})*)`, 'i').exec(s);
  if (span) {
    const [a, b] = [GERMAN_WEEKDAYS[span[1].toLowerCase()], GERMAN_WEEKDAYS[span[2].toLowerCase()]];
    weekdays = new Set();
    for (let d = a; ; d = (d + 1) % 7) {
      weekdays.add(d);
      if (d === b) break;
    }
    s = s.replace(span[0], 'vom');
  } else if (every) {
    weekdays = new Set([...every[0].matchAll(new RegExp(WD, 'gi'))].map((m) => GERMAN_WEEKDAYS[m[1].toLowerCase()]));
    s = s.replace(every[0], ' ');
  }
  // Weekday names in front of a date are labels only ("Samstag, 17. Oktober").
  s = s.replace(new RegExp(`${WD},?\\s*`, 'gi'), '');
  const tokens = [...s.matchAll(/(?<![\d.])(\d{1,2})\.(?:\s*(\p{L}+))?(?:\s+(\d{4}))?/gu)].map((m) => {
    const month = m[2] && GERMAN_MONTHS.indexOf(m[2].toLowerCase());
    return { index: m.index, end: m.index + m[0].length, day: Number(m[1]), month: month >= 0 ? month : null, year: m[3] ? Number(m[3]) : null };
  });
  // "1. und 8. November 2026": a date without month or year takes the next date's.
  for (let i = tokens.length - 2; i >= 0; i--) {
    tokens[i].month ??= tokens[i + 1].month;
    tokens[i].year ??= tokens[i + 1].year;
  }
  const valid = tokens.filter((t) => t.month !== null && t.year !== null);
  const dateOf = (t) => new Date(Date.UTC(t.year, t.month, t.day));
  const dates = new Set();
  for (let i = 0; i < valid.length; i++) {
    const t = valid[i];
    const next = valid[i + 1];
    if (next && /^\s*bis\s*$/.test(s.slice(t.end, next.index))) {
      i++;
      if (singlesOnly) continue;
      const end = dateOf(next);
      let start = dateOf(t);
      // "vom 16. Januar bis 27. Februar 2027" took 2027 for both; "15. November bis 21. März 2027" can't.
      if (start > end) start = new Date(Date.UTC(t.year - 1, t.month, t.day));
      for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) if (!weekdays || weekdays.has(d.getUTCDay())) dates.add(isoOf(d));
    } else {
      dates.add(isoOf(dateOf(t)));
    }
  }
  return [...dates].sort();
}

/** "Thun ab" / "Interlaken Ost an" / "Thun ab (Bahnhof & Werft)" / "Abfahrt Thun | Abendessen" -> { pier, kind }. */
function stopLabel(label) {
  const l = label.replace(/\s+/g, ' ').trim();
  let m = /^(.+?),?\s+(ab|an)\b\s*(?:\(.*\))?\s*\*?$/.exec(l);
  if (m) return { pier: m[1].replace(/\s*\(.*?\)\s*$/, '').trim(), kind: m[2] };
  m = /^(Abfahrt|Ankunft)\s+([^|]+?)\s*(?:\||$)/.exec(l);
  if (m) return { pier: m[2].trim(), kind: m[1] === 'Abfahrt' ? 'ab' : 'an' };
  return null;
}
const clockIn = (cell) => [...cell.matchAll(/(\d{1,2})[.:](\d{2})\s*(?:Uhr|h)?/g)].map((m) => hhmm(m[1], m[2]));

/**
 * The sailings of one schedule table, each a list of { pier, kind, time }. Layouts BLS uses:
 *  - one pier per row, one time column ("Thun ab | 19.10 Uhr"), or several ("Thun ab | 10.30 Uhr | 14.30 Uhr",
 *    "Interlaken Ost ab | 11.07 Uhr / 14.07 Uhr"): one sailing per column;
 *  - the piers in the header row ("Rundfahrt | Spiez ab | Spiez an"), one sailing per row;
 *  - two stops in one row ("Interlaken Ost ab | Brienz an" with "09.07 Uhr | 10.20 Uhr").
 */
function sailingsOf(rows, unknown) {
  const known = (label) => {
    const stop = stopLabel(label);
    if (stop && !BLS_PIERS.has(stop.pier)) {
      if (!/^(Türöffnung|Nachtessen|Schiff|Station|Zuganschluss|Apéro|Einlass|Boarding)/i.test(stop.pier)) unknown.add(stop.pier);
      return null;
    }
    return stop;
  };
  // Piers in the header row.
  const header = rows[0]?.slice(1).map(known) ?? [];
  if (header.length >= 2 && header.every(Boolean)) {
    return rows.slice(1).map((row) => row.slice(1).flatMap((cell, i) => clockIn(cell).slice(0, 1).map((time) => ({ ...header[i], time }))));
  }
  const columns = [];
  let base = 0; // an "oder" row starts other sailings
  for (const row of rows) {
    if (/^oder$/i.test(row[0]?.trim() ?? '')) {
      base = columns.length;
      continue;
    }
    // "X ab | Y an" = "t1 | t2": both stops belong to the same sailing. ("Abfahrt Thun | Abendessen"
    // = "18.30 Uhr" is one stop with a note.)
    const labels = row[0].split('|').map((s) => s.trim());
    const pairedTimes = row.slice(1).join(' ').split('|').map(clockIn);
    if (labels.length > 1 && pairedTimes.length === labels.length && pairedTimes.every((t) => t.length === 1)) {
      const stops = labels.map(known);
      if (stops.every(Boolean)) (columns[base] ??= []).push(...stops.map((s, i) => ({ ...s, time: pairedTimes[i][0] })));
      continue;
    }
    const stops = [known(labels[0])];
    if (!stops[0]) continue;
    const times = row.slice(1).flatMap(clockIn);
    times.forEach((time, i) => (columns[base + i] ??= []).push({ ...stops[0], time }));
  }
  return columns.filter(Boolean);
}

/** A sailing's stops: the first departure, the last arrival, and a pier the boat stops at once ("Spiez an 11.30", "Spiez ab 11.45" -> Spiez 11.45). */
function routeOf(sailing) {
  if (sailing.length < 2 || sailing[0].kind !== 'ab' || sailing[sailing.length - 1].kind !== 'an') return null;
  const stops = [];
  for (const s of sailing) {
    const prev = stops[stops.length - 1];
    if (prev && prev.pier === s.pier && prev.kind === 'an' && s.kind === 'ab') {
      prev.time = s.time;
      prev.kind = 'ab';
    } else stops.push({ ...s });
  }
  return stops.length >= 2 ? stops.map(({ pier, time }) => ({ pier, time })) : null;
}

/** The page's title and introduction (the lead paragraph under the heading). */
function headOf(html) {
  const head = /<h1[^>]*>(.*?)<\/h1>\s*(?:<p class="text-18px[^"]*">(.*?)<\/p>)?/s.exec(html);
  return { title: text(head?.[1] ?? ''), lead: text(head?.[2] ?? '') };
}

/** One "Schiffserlebnis" page -> a cruise (without other languages), or null with the reason. */
function parseOffer(html, url) {
  const start = html.indexOf('node--view-mode-full');
  if (start < 0) return { skip: 'no offer node' };
  const lake = /node--type-offer node--view-mode-full (lake-[a-z]+)/.exec(html)?.[1] ?? null;
  // Only the offer itself: the "Das könnte Sie auch interessieren" teasers below it are other offers.
  const end = html.indexOf('field--name-field-offer-related', start);
  const node = html.slice(start, end < 0 ? undefined : end);
  const { title, lead } = headOf(html);
  if (!title) return { skip: 'no title' };

  // Dates under "Verfügbarkeit" (only explicit days), for a schedule whose table has none.
  const availability = /field--name-field-offer-dates-text field__item">(.*?)<\/div>/s.exec(node)?.[1] ?? '';
  const listedDates = germanDates(text(availability.replace(/<br\s*\/?>|<\/p>/g, ' / ')), { singlesOnly: true });

  const unknown = new Set();
  const skipped = [];
  const departures = [];
  // The info boxes: each is a "paragraphs-items--pg-table" block with a heading, a table and a note.
  for (const block of node.split(/<div class="paragraphs-items paragraphs-items--/).slice(1)) {
    if (!block.startsWith('pg-table')) continue;
    const heading = text(/<h2[^>]*>(.*?)<\/h2>/s.exec(block)?.[1] ?? '');
    const caption = text(/<caption[^>]*>(.*?)<\/caption>/s.exec(block)?.[1] ?? '');
    const rows = [...block.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)].map((m) => [...m[1].matchAll(/<t[dh][^>]*>(.*?)<\/t[dh]>/gs)].map((c) => text(c[1])));
    const note = text(block.replace(/<table.*?<\/table>/gs, '').replace(/<h2.*?<\/h2>/gs, ''));
    const routes = sailingsOf(rows, unknown).map(routeOf).filter(Boolean);
    if (!routes.length) continue; // a price list, or no boat timetable
    // A meal or programme on a regular timetable boat, not a sailing of its own.
    if (/gemäss Fahrplan|\bKurse?\s*\d/i.test(`${heading} ${note}`)) {
      skipped.push(`${heading || 'Fahrplan'}: on a regular timetable boat`);
      continue;
    }
    const dates = germanDates(`${heading.replace(/^Fahrplan\b/, '')} ${caption}`);
    const days = dates.length ? dates : listedDates;
    if (!days.length) {
      skipped.push(`${heading || 'Fahrplan'}: no date ("${caption}")`);
      continue;
    }
    for (const date of days) for (const stops of routes) departures.push({ date, stops });
  }

  // Sold out: listed days, or the whole offer ("Das Silvester-Schiff ... ist ausgebucht";
  // "Das Weihnachtsschiff 2026 ist ausgebucht" covers 2026 only). "Vorverkauf startet ..." is not sold out.
  const soldOutDays = new Set([...(/field--name-field-offer-soldouts">(.*?)<\/div>\s*<\/div>\s*<\/div>/s.exec(node)?.[1] ?? '').matchAll(/datetime="(\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]));
  const soldOutText = text(/field--name-field-offer-soldout-text field__item">(.*?)<\/div>/s.exec(node)?.[1] ?? '');
  const soldOutYear = /(\d{4}) (?:ist|sind) ausgebucht/.exec(soldOutText)?.[1];
  const allSoldOut = /ausgebucht/i.test(soldOutText);
  const isSoldOut = (date) => soldOutDays.has(date) || (allSoldOut && (!soldOutYear || date.startsWith(soldOutYear)));

  // The adult fare of the package: "Erwachsene", else "pro Person", else the first full price
  // that isn't a "from" price ("ab CHF 32.00", the ticket alone) or the trip without the meal.
  const priceRows = [];
  for (const block of node.split(/<div class="paragraphs-items paragraphs-items--/).slice(1)) {
    if (!/^pg-table/.test(block) || !/<h2[^>]*>\s*(?:Preis|Exklusiver Preisvorteil)/.test(block)) continue;
    for (const m of block.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)) {
      const cells = [...m[1].matchAll(/<t[dh][^>]*>(.*?)<\/t[dh]>/gs)].map((c) => text(c[1]));
      if (cells.length >= 2 && /^CHF\s*\d/.test(cells[1])) priceRows.push(cells);
    }
  }
  const fare =
    priceRows.find(([l]) => /^Erwachsene/i.test(l)) ??
    priceRows.find(([l]) => /pro Person/i.test(l)) ??
    priceRows.find(([l]) => !/ohne|Kinder|Halbtax|Seepass|GA\b|Pauschal/i.test(l));
  const price = fare ? amount(fare[1].replace(/^CHF\s*/, '')) : null;

  // The page's own "Jetzt kaufen" link, when it opens this offer in the shop (not the shop's front page).
  const booking = /href="(https:\/\/shop\.bls-schiff\.ch\/de\/activity\/[a-z0-9-]+)"[^>]*>\s*Jetzt kaufen/.exec(node)?.[1];

  return {
    lake,
    title,
    lead,
    price,
    unknown: [...unknown],
    skipped,
    departures: departures.map(({ date, stops }) => ({
      date,
      from: stops[0].pier,
      depart: stops[0].time,
      to: stops[stops.length - 1].pier,
      arrive: stops[stops.length - 1].time,
      ...(stops.length > 2 ? { stops } : {}),
      ...(booking ? { booking } : {}),
      ...(isSoldOut(date) ? { soldOut: true } : {}),
    })),
  };
}

async function readBls({ log = () => {} } = {}) {
  requests = 0;
  const today = todayZurich();
  const sitemap = await blsFetch(`${BLS}/sitemap.xml`);
  const pages = [...sitemap.matchAll(/<url><loc>(https:\/\/www\.bls-schiff\.ch\/de\/schiffserlebnisse\/([a-z0-9-]+))<\/loc>(.*?)<\/url>/gs)].map(([, url, slug, rest]) => ({
    url,
    slug,
    en: /hreflang="en" href="([^"]+)"/.exec(rest)?.[1],
    fr: /hreflang="fr" href="([^"]+)"/.exec(rest)?.[1],
  }));
  if (!pages.length) throw new Error('no Schiffserlebnis page in the site map');
  const cruises = [];
  for (const page of pages) {
    if (NOT_A_SAILING.test(page.slug)) continue;
    const html = await blsFetch(page.url).catch((error) => {
      if (error.status === 404) return null; // listed but taken down
      throw error;
    });
    if (html === null) continue;
    const offer = parseOffer(html, page.url);
    for (const s of offer.skipped ?? []) log(`${page.slug}: skipped ${s}`);
    if (offer.unknown?.length) log(`${page.slug}: pier not known: ${offer.unknown.join(', ')}`);
    if (!offer.departures?.length) continue;
    const upcoming = offer.departures.some((d) => d.date >= today);
    const title = { de: offer.title };
    const description = offer.lead ? { de: offer.lead } : {};
    // The operator's own English and French title and introduction, only for cruises still to come.
    for (const lang of ['en', 'fr']) {
      if (!upcoming || !page[lang] || requests >= BLS_MAX_REQUESTS) continue;
      const other = await blsFetch(page[lang]).catch(() => null);
      if (!other) continue;
      const head = headOf(other);
      if (head.title) title[lang] = head.title;
      if (head.lead) description[lang] = head.lead;
    }
    cruises.push({
      id: `bls:${page.slug}`,
      url: page.url,
      lake: offer.lake,
      title,
      ...(Object.keys(description).length ? { description } : {}),
      ...(offer.price ? { price: { amount: offer.price, currency: 'CHF' } } : {}),
      departures: offer.departures,
    });
  }
  log(`${requests} requests`);
  return { source: `${BLS}/de/schiffserlebnisse`, cruises };
}

const READERS = { bsg: readBsg, lnm: readLnm, sgz: readSgz, vlines: readVlines, sgv: readSgv, sbs: readSbs, bls: readBls };

// --- Main -----------------------------------------------------------------------------------------
async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const onlyArg = process.argv.find((a) => a.startsWith('--only'));
  const only = onlyArg ? (onlyArg.includes('=') ? onlyArg.split('=')[1] : process.argv[process.argv.indexOf(onlyArg) + 1]).split(',') : Object.keys(READERS);
  const today = todayZurich();
  let stored = { operators: {} };
  try {
    stored = JSON.parse(await readFile(OUT_FILE, 'utf8'));
  } catch {
    // First run: nothing stored yet.
  }

  const next = { operators: { ...stored.operators } };
  const failed = [];
  for (const id of only) {
    const reader = READERS[id];
    if (!reader) throw new Error(`Unknown operator "${id}" (known: ${Object.keys(READERS).join(', ')})`);
    try {
      const { source, cruises } = await reader();
      const upcoming = cruises
        .map((c) => ({ ...c, departures: c.departures.filter((d) => d.date >= today).sort((a, b) => (a.date + a.depart).localeCompare(b.date + b.depart)) }))
        .filter((c) => c.departures.length || c.weekday !== undefined)
        .sort((a, b) => a.id.localeCompare(b.id));
      if (!cruises.length) throw new Error('no cruise found: the page layout has probably changed');
      next.operators[id] = { source, fetchedAt: new Date().toISOString(), cruises: upcoming };
      const n = upcoming.reduce((sum, c) => sum + c.departures.length, 0);
      console.log(`${id}: ${upcoming.length} cruises, ${n} upcoming departures`);
    } catch (error) {
      failed.push(id);
      console.error(`${id}: FAILED, keeping the last good data. ${error.message}`);
    }
  }

  // Compare without the fetch timestamps, so an unchanged scrape doesn't rewrite the file.
  const strip = (o) => JSON.stringify(Object.fromEntries(Object.entries(o.operators).map(([k, v]) => [k, { ...v, fetchedAt: undefined }])));
  if (strip(next) === strip(stored)) console.log('No change.');
  else if (dryRun) console.log('(dry run, not written)');
  else {
    await mkdir(path.dirname(OUT_FILE), { recursive: true });
    await writeFile(OUT_FILE, `${JSON.stringify(next, null, 1)}\n`);
    console.log(`Wrote ${path.relative(process.cwd(), OUT_FILE)}`);
  }
  if (failed.length) process.exit(1);
}

// Run only when started as a script, not when a test imports sgvDates.
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
