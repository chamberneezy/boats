// The automatic changes from official disruption messages (deploy/jobs/autoChanges.mjs): only the two
// well-defined kinds are applied, everything they write passes the same checks as hand-made data.
import assert from 'node:assert/strict';
import { test } from 'node:test';
// @ts-expect-error plain JavaScript module of the Cloud Run job
import { autoChanges } from '../../deploy/jobs/autoChanges.mjs';
import { validAutoChange } from '../autoChanges.ts';
import { validateNotices } from '../notices.ts';
import { DATA_LANGS, NOTICES_SCHEMA_VERSION } from '../../src/timetable/types.ts';
import officialTexts from '../../src/data/officialTexts.json' with { type: 'json' };

const piers = new Map([
  ['8014587', { name: 'Konstanz', lakes: ['lake-constance'] }],
  ['8506155', { name: 'Mammern', lakes: ['lake-constance'] }],
  ['8508492', { name: 'Luzern', lakes: ['lake-lucerne'] }],
  ['8501038', { name: 'Corsier', lakes: ['lake-geneva'] }],
]);
const agencyLakes = { 185: ['lake-lucerne'], 193: ['lake-constance'], 184: ['lake-geneva'] };
const now = new Date('2026-12-22T10:00:00Z');
const on = { enabled: true, ignore: [] as string[] };
const closure = (id: string, pier: string, name: string) => ({
  id,
  lines: ['85:193:3820'],
  piers: [{ id: pier, name }],
  from: '2026-10-05T08:30:58Z',
  until: '2030-12-31T00:00:00Z',
  summary: { de: `Haltestelle ${name} (See) nicht bedient`, en: `${name} (See) stop is closed`, fr: `Arrêt ${name} non desservi`, it: `Fermata ${name} non servita` },
  consequence: { de: 'Wegen Niedrigwasser bis auf weiteres nicht bedient', en: 'Due to low water levels, not served until further notice' },
  reason: {},
  journeys: [],
});
const extraBoat = {
  id: 'x-extra',
  lines: ['85:185:3600'],
  piers: [{ id: '8508492', name: 'Luzern' }],
  from: '2026-12-29T09:05:00Z',
  until: '2026-12-29T09:15:00Z',
  summary: { de: 'Zusatzsschiff 10:10 Uhr ab Steg 2', en: 'Extra boat at 10.10 am from Pier 2' },
  consequence: {},
  reason: {},
  journeys: [],
};
const interruption = {
  id: 'x-geneva',
  lines: ['85:184:2'],
  piers: [{ id: '8501038', name: 'Corsier' }],
  from: '2026-12-22T05:00:00Z',
  until: '2026-12-22T07:00:00Z',
  summary: { en: 'Interrupted service between Corsier GE (lac) and Bellevue GE (lac) [boat]', fr: 'Interruption entre Corsier et Bellevue' },
  consequence: {},
  reason: {},
  journeys: [{ line: '85:184:2', origin: '8501038', departure: '2026-12-22T06:40:00+01:00' }],
};

test('closures become pier skips with one merged notice; extra boats stay email-only', () => {
  const out = autoChanges([closure('a', '8014587', 'Konstanz'), closure('b', '8506155', 'Mammern'), extraBoat], { piers, agencyLakes, settings: on, now });
  assert.deepEqual(
    out.changes.map((c: any) => [c.lake, c.line, c.from, c.until, c.skipStops]),
    [
      ['lake-constance', '3820', '2026-10-05', null, ['8014587']],
      ['lake-constance', '3820', '2026-10-05', null, ['8506155']],
    ],
  );
  assert.ok(out.changes.every(validAutoChange));
  assert.equal(out.notices.length, 1);
  assert.equal(out.notices[0].title, 'Not served: Konstanz, Mammern');
  assert.equal(out.notices[0].details[0], 'These piers are not served: Konstanz, Mammern.');
  assert.deepEqual(validateNotices({ schemaVersion: NOTICES_SCHEMA_VERSION, note: '', notices: out.notices }), []);
  assert.equal(out.applied.length, 2);
});

test('an interruption naming its trips withdraws them that day', () => {
  const out = autoChanges([interruption], { piers, agencyLakes, settings: on, now });
  assert.deepEqual(out.changes.map((c: any) => [c.lake, c.line, c.from, c.until, c.departures]), [
    ['lake-geneva', '2', '2026-12-22', '2026-12-22', [{ pier: '8501038', time: '06:40' }]],
  ]);
  assert.ok(out.changes.every(validAutoChange));
  assert.equal(out.notices[0].title, 'Some trips do not run');
  assert.equal(out.notices[0].i18n.fr.details[0], 'Interruption entre Corsier et Bellevue.');
  assert.deepEqual(validateNotices({ schemaVersion: NOTICES_SCHEMA_VERSION, note: '', notices: out.notices }), []);
  // Without named trips it is only an email.
  assert.equal(autoChanges([{ ...interruption, journeys: [] }], { piers, agencyLakes, settings: on, now }).changes.length, 0);
});

test('the switch file turns it off or skips single messages; past messages do nothing', () => {
  const messages = [closure('a', '8014587', 'Konstanz'), interruption];
  assert.equal(autoChanges(messages, { piers, agencyLakes, settings: { enabled: false, ignore: [] }, now }).changes.length, 0);
  assert.deepEqual(autoChanges(messages, { piers, agencyLakes, settings: { enabled: true, ignore: ['a'] }, now }).changes.map((c: any) => c.auto), ['x-geneva']);
  assert.equal(autoChanges([interruption], { piers, agencyLakes, settings: on, now: new Date('2026-12-24T10:00:00Z') }).changes.length, 0);
  // A pier that isn't one of ours, or no line, is left to the email.
  assert.equal(autoChanges([{ ...closure('c', '8599999', 'Wangen'), piers: [{ id: '8599999', name: 'Wangen' }] }], { piers, agencyLakes, settings: on, now }).changes.length, 0);
  assert.equal(autoChanges([{ ...closure('d', '8014587', 'Konstanz'), lines: [] }], { piers, agencyLakes, settings: on, now }).changes.length, 0);
});

test('the operator sentence reaches every language: the feed, the reviewed table, or English and reported', () => {
  const table = { texts: { 'Due to low water levels, not served until further notice': { ar: 'بسبب انخفاض منسوب المياه', ja: '水位低下のため', zh: '由于水位过低', hi: 'जल-स्तर कम होने के कारण' } } };
  const out = autoChanges([closure('a', '8014587', 'Konstanz')], { piers, agencyLakes, settings: on, now, officialTexts: table });
  const n = out.notices[0];
  assert.equal(n.i18n.de.details[1], 'Wegen Niedrigwasser bis auf weiteres nicht bedient.');
  assert.equal(n.i18n.ar.details[1], 'بسبب انخفاض منسوب المياه.');
  assert.equal(n.i18n.ja.details[1], '水位低下のため。');
  assert.equal(n.i18n.hi.details[1], 'जल-स्तर कम होने के कारण।');
  assert.deepEqual(out.untranslated, []);
  for (const lang of DATA_LANGS) assert.ok(n.i18n[lang]?.title && n.i18n[lang].details.length === 3, lang);
  // Not in the table: English for the four, and named for the alert email.
  const bare = autoChanges([closure('a', '8014587', 'Konstanz')], { piers, agencyLakes, settings: on, now, officialTexts: { texts: {} } });
  assert.equal(bare.notices[0].i18n.hi.details[1], 'Due to low water levels, not served until further notice.');
  assert.deepEqual(bare.untranslated, ['Due to low water levels, not served until further notice']);
  // Several piers in each language's own punctuation.
  const two = autoChanges([closure('a', '8014587', 'Konstanz'), closure('b', '8506155', 'Mammern')], { piers, agencyLakes, settings: on, now, officialTexts: table });
  assert.equal(two.notices[0].i18n.ja.title, '寄港なし：Konstanz、Mammern');
  assert.equal(two.notices[0].i18n.ar.title, 'لا تتوقف القوارب في: Konstanz، Mammern');
});

test('an interruption summary is in our own words in the four languages', () => {
  const out = autoChanges([interruption], { piers, agencyLakes, settings: on, now, officialTexts: { texts: {} } });
  assert.equal(out.notices[0].i18n.ja.details[0], 'Corsier GE (lac)とBellevue GE (lac)の間で運航を中止しています。');
  assert.equal(out.notices[0].i18n.zh.details[0].startsWith('Corsier GE (lac)与Bellevue GE (lac)之间停航'), true);
  assert.deepEqual(out.untranslated, []);
});

test('src/data/officialTexts.json: every sentence in Arabic, Japanese, Chinese and Hindi', () => {
  const texts = (officialTexts as { texts: Record<string, Record<string, string>> }).texts;
  assert.ok(Object.keys(texts).length > 0);
  for (const [en, byLang] of Object.entries(texts)) {
    assert.equal(en, en.trim().replace(/[.。]$/, ''), `key without a final full stop: ${en}`);
    for (const lang of ['ar', 'ja', 'zh', 'hi']) assert.ok(byLang[lang]?.trim(), `${en}: ${lang} missing`);
    for (const lang of Object.keys(byLang)) assert.ok(['ar', 'ja', 'zh', 'hi'].includes(lang), `${en}: ${lang} is given by the feed itself`);
  }
});
