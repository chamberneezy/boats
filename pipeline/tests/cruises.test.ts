// Special-cruise detection (pipeline/cruises.ts): the rule itself on a tiny made-up timetable, and
// that every stop name the scrapers record still resolves to exactly one of our piers.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { TimetableManifest, TimetablePackage } from '../../src/timetable/types.ts';
import { DATA_LANGS } from '../../src/timetable/types.ts';
import type { CruiseTranslations } from '../cruises.ts';
import { CRUISE_DESCRIPTIONS_FILE, CRUISE_SOURCES, CRUISE_TITLES_FILE, CRUISE_TRANSLATIONS_FILE, missingLanguages, withTranslations, OPERATOR_CRUISES_FILE, detectCruises, englishDescription, englishTitle, nameDeployedCruises, operatorCruises, pierResolver } from '../cruises.ts';
// @ts-expect-error - plain JavaScript script, no type declarations
import { sgvDates } from '../../scripts/scrape-cruises.mjs';
import type { OperatorCruisesFile, ScrapedTrips } from '../cruises.ts';

const stop = (id: string, name: string, shortName: string) => ({ id, name, shortName, lat: 0, lon: 0, hasMultiplePiers: false });
// Two days from 2026-10-01; service 0 runs both days (bits 0 and 1 set).
const timetable: TimetablePackage = {
  schemaVersion: 1,
  lakeId: 'lake-test',
  source: { name: 'test', feed: 'test' },
  validFrom: '2026-10-01',
  validUntil: '2026-10-02',
  timezone: 'Europe/Zurich',
  settings: { minTransferMinutes: 5, maxWaitMinutes: 120, transferMinutesByStop: {}, hubs: [] },
  stops: [stop('1', 'Luzern Bahnhofquai', 'Luzern'), stop('2', 'Küssnacht am Rigi (See)', 'Küssnacht'), stop('3', 'Weggis (See)', 'Weggis')],
  lines: [{ id: '3600', category: 'BAT' }],
  services: [{ id: 's', days: Buffer.from([0b11]).toString('base64') }],
  trips: [{ id: 't', line: '3600', kurs: '29', headsign: 'Weggis', service: 0, stops: [[0, 36000, 36000, null], [2, 38400, 38400, null]] }],
};
const scraped: ScrapedTrips = {
  source: 'https://example.ch/deployments',
  fetchedAt: '2026-10-01T00:00:00Z',
  routes: {
    regular: [['10:00', 'Luzern'], ['10:40', 'Weggis']],
    evening: [['23:30', 'Luzern'], ['00:15', 'Kussnacht am Rigi'], ['00:50', 'Nowhere']],
    split: [['10:00', 'Luzern'], ['10:40', 'Weggis'], ['11:20', 'Luzern']],
    shuttle: [['12:05', 'Luzern'], ['12:15', 'Weggis'], ['12:30', 'Luzern']],
  },
  days: {
    '2026-09-30': { '108': 'evening' }, // before "today": dropped
    '2026-10-01': { '029': 'regular', '108': 'evening' },
    '2026-10-02': {
      '29': 'evening', // a regular line's Kurs on an extra run: not a special cruise
      '208': 'evening',
      '210': 'split', // the operator files the public 10:00 boat under another Kurs (ZSG's 2501/2502 case)
      '212': 'shuttle', // a 25-minute loop that is no public sailing: a shuttle, not a cruise
    },
  },
};

test('a deployed Kurs that is no public sailing that day, and no regular line, is a special cruise', () => {
  const { pkg, unresolvedNames } = detectCruises('lake-test', timetable, scraped, '2026-10-01');
  assert.equal(pkg.validFrom, '2026-10-01');
  assert.equal(pkg.validUntil, '2026-10-02');
  assert.deepEqual(pkg.cruises.map((c) => `${c.date} ${c.kurs}`), ['2026-10-01 108', '2026-10-02 208']);
  // Times are seconds after the cruise day's midnight and keep counting past it.
  assert.deepEqual(pkg.cruises[0].stops, [
    { pierId: '1', name: 'Luzern', time: 23 * 3600 + 30 * 60 },
    { pierId: '2', name: 'Kussnacht am Rigi', time: 86400 + 15 * 60 },
    { pierId: null, name: 'Nowhere', time: 86400 + 50 * 60 },
  ]);
  assert.deepEqual(unresolvedNames, ['Nowhere']);
});

test('an ambiguous stop name resolves to no pier rather than a guess', () => {
  const twins = { ...timetable, stops: [stop('1', 'Horgen (See)', 'Horgen'), stop('2', 'Horgen Autoquai', 'Horgen')] };
  assert.equal(pierResolver(twins)('Horgen'), null);
  assert.equal(pierResolver(twins)('Horgen Autoquai'), '2');
});

test('a two-language pier is found by either of its names', () => {
  const murten = { ...timetable, stops: [stop('1', 'Murten/Morat (Schiff/bateau)', 'Murten/Morat')] };
  assert.equal(pierResolver(murten)('Morat'), '1');
  assert.equal(pierResolver(murten)('Murten'), '1');
  assert.equal(pierResolver(murten)('Murten/Morat'), '1');
});

for (const [lakeId, file] of Object.entries(CRUISE_SOURCES)) {
  const out = join(import.meta.dirname, '..', 'out', lakeId);
  const ready = existsSync(join(out, 'manifest.json'));
  test(`${lakeId}: every stop name in ${file} is one of our piers`, { skip: !ready && `no built package in ${out}` }, () => {
    const manifest: TimetableManifest = JSON.parse(readFileSync(join(out, 'manifest.json'), 'utf8'));
    const pkg: TimetablePackage = JSON.parse(readFileSync(join(out, manifest.timetable.path), 'utf8'));
    const trips: ScrapedTrips = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', file), 'utf8'));
    const resolve = pierResolver(pkg);
    const names = new Set(Object.values(trips.routes).flatMap((route) => route.map(([, name]) => name)));
    assert.deepEqual([...names].filter((name) => !resolve(name)), []);
  });
}

test('operator-listed cruises: regular-sailing packages, shuttles and English titles', () => {
  const lake = { ...timetable, lakeId: 'lake-biel' };
  const departure = (date: string, depart: string, arrive: string) => ({ date, from: 'Luzern', depart, to: 'Luzern', arrive });
  const file: OperatorCruisesFile = {
    operators: {
      bsg: {
        source: 'https://example.ch/events',
        fetchedAt: '2026-10-01T00:00:00Z',
        cruises: [
          // Lunch on the public 10:00 boat (Kurs 29): a package, also after the timetable's last day.
          { id: 'bsg:lunch', url: 'https://example.ch/lunch', title: { de: 'Mittagsfahrt' }, departures: [departure('2026-10-01', '10:00', '12:00'), departure('2026-10-05', '10:00', '12:00')] },
          // Next season's package, listed only past the timetable: checked against the same weekday 52 weeks earlier.
          { id: 'bsg:next-lunch', url: 'https://example.ch/lunch', title: { de: 'Mittagsfahrt' }, departures: [departure('2027-09-30', '10:00', '12:00')] },
          // An evening fondue boat: kept, also after the timetable's last day; a 30-minute run is a shuttle.
          {
            id: 'bsg:fondue',
            url: 'https://example.ch/fondue',
            title: { de: 'Fondue-Schiff' },
            price: { amount: 68, currency: 'CHF' },
            departures: [departure('2026-10-02', '19:00', '22:00'), { ...departure('2026-10-09', '19:00', '00:30'), soldOut: true }, departure('2026-10-03', '19:00', '19:30'), departure('2027-09-30', '19:00', '22:00')],
          },
        ],
      },
    },
  };
  file.operators.bsg.cruises[2].description = { de: 'Käsefondue an Bord.' };
  const { cruises, untranslated } = operatorCruises('lake-biel', lake, file, { 'Fondue-Schiff': 'Fondue boat' }, '2026-10-01', { 'Käsefondue an Bord.': 'Cheese fondue on board.' });
  assert.deepEqual(cruises[0].description, { de: 'Käsefondue an Bord.', en: 'Cheese fondue on board.' });
  assert.deepEqual(cruises[0].descriptionOwn, ['de']); // the English is our reviewed translation, so the apps say so
  assert.deepEqual(cruises.map((c) => `${c.date} ${c.title?.en}`), ['2026-10-02 Fondue boat', '2026-10-09 Fondue boat', '2027-09-30 Fondue boat']);
  assert.deepEqual(untranslated, ['Mittagsfahrt']);
  const late = cruises[1];
  assert.equal(late.kurs, '');
  assert.equal(late.soldOut, true);
  assert.deepEqual(late.price, { amount: 68, currency: 'CHF' });
  assert.equal(late.stops[1].time, 86400 + 30 * 60); // past midnight keeps counting
});

const operatorFile = join(import.meta.dirname, '..', '..', OPERATOR_CRUISES_FILE);
test('every operator-listed cruise has an English title', { skip: !existsSync(operatorFile) && 'no scraped operator cruises' }, () => {
  const file: OperatorCruisesFile = JSON.parse(readFileSync(operatorFile, 'utf8'));
  const titles = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', CRUISE_TITLES_FILE), 'utf8'));
  const missing = Object.values(file.operators).flatMap((o) => o.cruises.filter((c) => !englishTitle(c, titles)).map((c) => Object.values(c.title)[0]));
  assert.deepEqual(missing, [], `add an English title to ${CRUISE_TITLES_FILE}`);
});

test('every operator-listed cruise description has an English version', { skip: !existsSync(operatorFile) && 'no scraped operator cruises' }, () => {
  const file: OperatorCruisesFile = JSON.parse(readFileSync(operatorFile, 'utf8'));
  const descriptions = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', CRUISE_DESCRIPTIONS_FILE), 'utf8'));
  const missing = Object.values(file.operators).flatMap((o) =>
    o.cruises.filter((c) => c.description && !englishDescription(c, descriptions)).map((c) => Object.values(c.title)[0]));
  assert.deepEqual(missing, [], `add an English description to ${CRUISE_DESCRIPTIONS_FILE}`);
});

test('every operator-listed cruise has German, French and Italian (its own or reviewed)', { skip: !existsSync(operatorFile) && 'no scraped operator cruises' }, () => {
  const root = join(import.meta.dirname, '..', '..');
  const file: OperatorCruisesFile = JSON.parse(readFileSync(operatorFile, 'utf8'));
  const titles = JSON.parse(readFileSync(join(root, CRUISE_TITLES_FILE), 'utf8'));
  const descriptions = JSON.parse(readFileSync(join(root, CRUISE_DESCRIPTIONS_FILE), 'utf8'));
  const translations: CruiseTranslations = JSON.parse(readFileSync(join(root, CRUISE_TRANSLATIONS_FILE), 'utf8'));
  const missing = Object.values(file.operators).flatMap((o) =>
    o.cruises.flatMap((c) => {
      const title = { ...c.title, en: englishTitle(c, titles) ?? undefined };
      const description = c.description && { ...c.description, en: englishDescription(c, descriptions) ?? undefined };
      return [
        ...missingLanguages(title, translations.titles).map((lang) => `title ${lang}: ${title.en}`),
        ...missingLanguages(description, translations.descriptions).map((lang) => `description ${lang}: ${description!.en!.slice(0, 50)}`),
      ];
    }));
  assert.deepEqual(missing, [], `add them to ${CRUISE_TRANSLATIONS_FILE}, keyed by the English`);
});

test('the operator\'s own text wins over a translation, and English stays', () => {
  const table = { 'Fondue boat': { de: 'Fondue-Schiff (übersetzt)', fr: 'Bateau fondue', it: 'Battello della fondue' } };
  assert.deepEqual(withTranslations({ de: 'Fondue-Schiff', en: 'Fondue boat' }, table), { de: 'Fondue-Schiff', en: 'Fondue boat', fr: 'Bateau fondue', it: 'Battello della fondue' });
  assert.deepEqual(missingLanguages({ en: 'Mittagsfahrt' }, table), [...DATA_LANGS]);
});

test("SGV's date wording", () => {
  assert.deepEqual(sgvDates('Every Friday from 4 September to 16 October 2026 Except 25 September 2026').dates, ['2026-09-04', '2026-09-11', '2026-09-18', '2026-10-02', '2026-10-09', '2026-10-16']);
  assert.deepEqual(sgvDates('Every Friday from 23 October 2026 to 19 March 2027 Except: 25 December, 1 January 2027').dates.slice(8, 11), ['2026-12-18', '2027-01-08', '2027-01-15']);
  const fairy = sgvDates('Wednesday, 14 October 2026 | Fully booked Wednesday, 11 November 2026 | Fully booked Wednesday, 6 January 2027');
  assert.deepEqual(fairy.dates, ['2026-10-14', '2026-11-11', '2027-01-06']);
  assert.deepEqual(fairy.soldOut, ['2026-10-14', '2026-11-11']);
  assert.deepEqual(sgvDates('Every Sunday Excluding public holidays'), { dates: [], recurring: 0, soldOut: [] });
  assert.equal(sgvDates('Daily').dates.length, 0);
});

test('SGV pages name the deployed cruises; unmatched pages only past the deployments', () => {
  const stops = (dep: number, arr: number) => [
    { pierId: '1', name: 'Luzern', time: dep },
    { pierId: '1', name: 'Luzern', time: arr },
  ];
  const deployed = [
    { date: '2026-12-04', kurs: '651', stops: stops(18.5 * 3600, 22 * 3600 + 50 * 60) },
    { date: '2026-12-04', kurs: '654', stops: stops(18 * 3600 + 50 * 60, 22 * 3600 + 50 * 60) }, // same event, a later boat
    { date: '2026-12-06', kurs: '101', stops: stops(10.5 * 3600, 13 * 3600) }, // a Sunday
    { date: '2026-12-09', kurs: '500', stops: stops(19 * 3600, 21 * 3600) }, // nothing describes it
  ];
  const listed = [
    { date: '2026-12-04', kurs: '', stops: stops(18.5 * 3600, 22 * 3600 + 50 * 60), title: { en: 'Klausjagen' }, url: 'https://example.ch/k', soldOut: true, operator: 'SGV' },
    { date: '2026-12-08', kurs: '', stops: stops(19 * 3600, 21 * 3600), title: { en: 'Inside the window, no deployment' }, url: 'https://example.ch/x', operator: 'SGV' },
    { date: '2026-12-31', kurs: '', stops: stops(19.5 * 3600, 24.5 * 3600), title: { en: 'New Year' }, url: 'https://example.ch/ny', operator: 'SGV' },
  ];
  const templates = [{ weekday: 0, pierId: '1', time: 10.5 * 3600 + 5 * 60, fields: { title: { en: 'Brunch' }, url: 'https://example.ch/b' } }];
  const out = nameDeployedCruises(deployed, listed, templates, '2026-12-10');
  assert.deepEqual(out.map((c) => `${c.date} ${c.kurs || '-'} ${c.title?.en ?? '(untitled)'}`), [
    '2026-12-04 651 Klausjagen',
    '2026-12-04 654 Klausjagen',
    '2026-12-06 101 Brunch',
    '2026-12-09 500 (untitled)',
    '2026-12-31 - New Year',
  ]);
  assert.equal(out[0].soldOut, true);
  assert.equal(out[0].operator, undefined); // the boat stays the identity of a deployed cruise
  assert.equal(out[4].operator, 'SGV');
});
