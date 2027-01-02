// The analytics contract (src/analytics/events.ts), the GTM container built from it
// (analytics/gtm/container.json) and the shared vectors the apps test against
// (pipeline/tests/fixtures/analytics-vectors.json). Both files are built by `npm run build:gtm`;
// this fails while either is out of step with events.ts, while the container sends something the
// contract does not name, or when a name breaks GA4's limits or the privacy rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BANNED_PARAM_NAMES,
  EVENTS,
  GTM_ADDS,
  LAKE_REGION_BY_LAKE,
  OPERATOR_BY_LAKE,
  PAGE_CONTEXT,
  PARAMS,
  REGISTERED_DIMENSIONS,
  REGISTERED_METRICS,
  USER_PROPERTIES,
  departureDayBucket,
  departureDayBucketAt,
  eventParamNames,
  exactTripTime,
  linkDomain,
  tripKurs,
  type EventName,
  type EventSpec,
  type ParamDef,
} from '../../src/analytics/events.ts';
import { GA4_TEST_MEASUREMENT_ID, GA4_WEB_MEASUREMENT_ID, buildContainer, tagParamKeys, webEvents } from '../gtmContainer.ts';
import { buildVectors } from '../analyticsVectors.ts';
import { consentHeadScript } from '../../src/analytics/headScript.ts';

// Loaded by a computed path: these files import app code that only the app's own tsconfig resolves,
// so the pipeline's type check must not follow them (Node runs them fine).
type Section = { title: string; paragraphs: string[] };
type Notice = { updated?: string; sections: Section[] };
type Overlay = { updated: string; section: Section };
const src = (path: string) => new URL(`../../src/${path}`, import.meta.url).href;
const { CONSENT_TEXT } = (await import(src('analytics/consentText.ts'))) as { CONSENT_TEXT: Record<string, Record<string, string>> };
const { PRIVACY, PRIVACY_ANALYTICS, withAnalytics } = (await import(src('pages/legalContent.ts'))) as {
  PRIVACY: Record<string, Notice>;
  PRIVACY_ANALYTICS: Record<string, Overlay>;
  withAnalytics: (content: Notice, overlay: Overlay) => Notice;
};

const read = (path: string) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'));
const container = read('analytics/gtm/container.json');
const version = container.containerVersion;
const directory = read('src/data/directory.json');
const UI_LANGS = ['en', 'de', 'fr', 'it', 'ar', 'ja', 'zh', 'hi'] as const;

type GtmParam = { type: string; key?: string; value?: string; list?: GtmParam[]; map?: GtmParam[] };
const param = (item: { parameter?: GtmParam[] }, key: string) => item.parameter?.find((p) => p.key === key);
const rows = (list: GtmParam | undefined) =>
  (list?.list ?? []).map((row) => Object.fromEntries((row.map ?? []).map((cell) => [cell.key, cell.value])) as Record<string, string>);

test('the container and the vectors are built from events.ts (run `npm run build:gtm`)', () => {
  assert.deepEqual(container, JSON.parse(JSON.stringify(buildContainer())), 'analytics/gtm/container.json is out of step');
  assert.deepEqual(read('pipeline/tests/fixtures/analytics-vectors.json'), JSON.parse(JSON.stringify(buildVectors())), 'analytics-vectors.json is out of step');
});

test('every web event has exactly one GA4 tag, with its own parameters, behind consent', () => {
  const web = new Set<string>(webEvents());
  const eventTags = version.tag.filter((tag: { type: string }) => tag.type === 'gaawe');
  const sent = eventTags.map((tag: { parameter: GtmParam[] }) => param(tag, 'eventName')?.value);
  assert.deepEqual([...sent].sort(), [...web].sort(), 'GA4 event tags differ from the web events');
  const triggers = new Set(version.trigger.map((trigger: { triggerId: string }) => trigger.triggerId));
  for (const tag of eventTags) {
    const name = param(tag, 'eventName')!.value as EventName;
    assert.ok(tag.firingTriggerId?.length && tag.firingTriggerId.every((id: string) => triggers.has(id)), `${name}: no firing trigger`);
    const keys = rows(param(tag, 'eventSettingsTable')).map((row) => row.parameter);
    assert.deepEqual(keys, tagParamKeys(name), `${name}: tag parameters`);
    const consent = tag.consentSettings;
    assert.equal(consent?.consentStatus, 'NEEDED', `${name}: consent not required`);
    assert.ok(JSON.stringify(consent).includes('analytics_storage'), `${name}: analytics_storage not required`);
    assert.equal(param(tag, 'measurementIdOverride')?.value, '{{RT - ga4 measurement id by hostname}}');
  }
  for (const name of Object.keys(EVENTS) as EventName[]) {
    if (!web.has(name)) assert.ok(!sent.includes(name), `${name} is app-only but has a web tag`);
  }
});

test('every {{variable}} the container uses exists', () => {
  const names = new Set<string>([
    '_event', // GTM's own event name, used by custom event triggers
    ...version.variable.map((v: { name: string }) => v.name),
    ...(version.builtInVariable ?? []).map((v: { name: string }) => v.name),
  ]);
  const used = new Set([...JSON.stringify(version).matchAll(/\{\{([^}]+)\}\}/g)].map((m) => m[1]));
  for (const name of used) assert.ok(names.has(name), `{{${name}}} is not defined`);
});

test('statistics go to the Lacus web stream from lacusapp.ch only, test hosts to the test property, signals and ad personalisation off', () => {
  const rt = version.variable.find((v: { name: string }) => v.name === 'RT - ga4 measurement id by hostname');
  const map = rows(param(rt, 'map'));
  assert.deepEqual(map[0], { key: '^lacusapp\\.ch$', value: GA4_WEB_MEASUREMENT_ID });
  assert.deepEqual(
    map.slice(1),
    GA4_TEST_MEASUREMENT_ID ? ['^localhost$', '\\.web\\.app$', '\\.firebaseapp\\.com$'].map((key) => ({ key, value: GA4_TEST_MEASUREMENT_ID })) : [],
  );
  assert.notEqual(GA4_TEST_MEASUREMENT_ID, GA4_WEB_MEASUREMENT_ID);
  assert.equal(param(rt, 'setDefaultValue')?.value, 'false', 'another host must send nowhere');
  assert.equal(GA4_WEB_MEASUREMENT_ID, 'G-5R0HC1C6VL');
  // One Google tag per measurement ID, written out (not a variable), fired at Initialisation on the
  // same hosts the lookup sends to that ID.
  const googleTags = version.tag.filter((t: { type: string }) => t.type === 'googtag');
  const expected = GA4_TEST_MEASUREMENT_ID ? [GA4_WEB_MEASUREMENT_ID, GA4_TEST_MEASUREMENT_ID] : [GA4_WEB_MEASUREMENT_ID];
  assert.deepEqual(googleTags.map((t: Parameters<typeof param>[0]) => param(t, 'tagId')?.value), expected);
  for (const googleTag of googleTags) {
    const id = param(googleTag, 'tagId')?.value;
    const trigger = version.trigger.find((t: { triggerId: string }) => t.triggerId === googleTag.firingTriggerId[0]);
    assert.equal(trigger.type, 'INIT', id);
    const hostPattern = new RegExp(trigger.filter[0].parameter.find((p: { key: string }) => p.key === 'arg1').value, 'i');
    for (const { key, value } of map) {
      const host = key.replace(/^\^|\$$/g, '').replace(/\\\./g, '.').replace(/^\./, 'preview.');
      assert.equal(hostPattern.test(host), value === id, `${id} on ${host}`);
    }
    assert.equal(googleTag.consentSettings?.consentStatus, 'NEEDED', id);
    const settings = Object.fromEntries(rows(param(googleTag, 'configSettingsTable')).map((row) => [row.parameter, row.parameterValue]));
    assert.equal(settings.send_page_view, 'false', 'page_view must come only from its own tag');
    assert.equal(settings.allow_google_signals, 'false');
    assert.equal(settings.allow_ad_personalization_signals, 'false');
    assert.ok(Number(settings.cookie_expires) <= 396 * 86_400, 'cookies at most 13 months');
    assert.equal(settings.cookie_update, 'false');
  }
  assert.ok(!JSON.stringify(version).includes('user_id'), 'no user_id anywhere');
});

test('lake regions and operators cover every lake of the directory', () => {
  const lakes: string[] = directory.lakes.map((lake: { id: string }) => lake.id);
  assert.deepEqual(Object.keys(LAKE_REGION_BY_LAKE).sort(), [...lakes].sort());
  // Lake Constance has several operators, so its trips name none.
  assert.deepEqual(lakes.filter((lake) => !OPERATOR_BY_LAKE[lake]), ['lake-constance']);
  for (const lake of Object.keys(OPERATOR_BY_LAKE)) assert.ok(lakes.includes(lake), lake);
  for (const name of ['LT - lake_region by page.lake_id', 'LT - lake_region by lake_id']) {
    const lt = version.variable.find((v: { name: string }) => v.name === name);
    assert.ok(lt, name);
    assert.deepEqual(Object.fromEntries(rows(param(lt, 'map')).map((row) => [row.key, row.value])), LAKE_REGION_BY_LAKE, name);
  }
  for (const lake of lakes) assert.match(lake, new RegExp(PARAMS.lake_id.pattern!));
});

test('names and values keep to GA4’s limits and the privacy rules', () => {
  const snake = /^[a-z][a-z0-9_]*$/;
  const defs = PARAMS as Record<string, ParamDef>;
  for (const [name, def] of Object.entries(defs)) {
    assert.match(name, snake, name);
    assert.ok(name.length <= 40, `${name}: longer than 40`);
    assert.ok(!(BANNED_PARAM_NAMES as readonly string[]).includes(name), `${name} is a banned name`);
    for (const value of def.values ?? []) assert.ok(value.length > 0 && value.length <= 100, `${name}: value ${value}`);
    assert.ok(def.kind !== 'format' || def.pattern, `${name}: a format needs a pattern`);
  }
  for (const name of Object.keys(EVENTS) as EventName[]) {
    assert.match(name, snake, name);
    assert.ok(name.length <= 40, `${name}: longer than 40`);
    assert.ok(!/^(firebase_|google_|ga_)/.test(name), `${name}: reserved prefix`);
    const own = eventParamNames(name);
    for (const key of own) assert.ok(key in defs, `${name}.${key} has no definition in PARAMS`);
    const spec: EventSpec = EVENTS[name];
    // One hit carries one variant: its own parameters plus, on the web, the page context and what GTM adds.
    const hits = 'variants' in spec ? Object.entries(spec.variants).map(([type, params]) => [`${name}.${type}`, ['content_type', ...Object.keys(params)]] as const) : [[name, own] as const];
    for (const [label, params] of hits) {
      const total = new Set([
        ...params,
        ...(spec.platforms.includes('web') ? Object.keys(PAGE_CONTEXT) : []),
        ...GTM_ADDS.everyEvent,
        ...((GTM_ADDS.timeOnPage as readonly string[]).includes(name) ? ['time_on_page_ms'] : []),
        ...(name === 'page_view' ? GTM_ADDS.pageViewOnly : []),
      ]);
      assert.ok(total.size <= 25, `${label}: ${total.size} parameters, GA4 takes 25`);
    }
  }
  for (const name of [...REGISTERED_DIMENSIONS, ...REGISTERED_METRICS]) assert.ok(name in defs, `${name} is registered but not defined`);
  for (const name of Object.keys(USER_PROPERTIES)) {
    assert.match(name, snake);
    assert.ok(name.length <= 24, `${name}: user property names take 24`);
  }
});

test('the shared helpers', () => {
  assert.equal(departureDayBucket('2026-12-29', '2026-12-30'), 'past');
  assert.equal(departureDayBucket('2026-12-30', '2026-12-30'), 'today');
  assert.equal(departureDayBucket('2026-12-31', '2026-12-30'), 'tomorrow');
  assert.equal(departureDayBucket('2027-01-06', '2026-12-30'), '2_7d');
  assert.equal(departureDayBucket('2027-01-07', '2026-12-30'), '8d_plus');
  // 23:00 UTC on 29 December is already 30 December in Switzerland.
  assert.equal(departureDayBucketAt('2026-12-29', Date.parse('2026-12-29T22:59:59Z') / 1000), 'today');
  assert.equal(departureDayBucketAt('2026-12-29', Date.parse('2026-12-29T23:00:00Z') / 1000), 'past');
  // Summer time: Swiss midnight is 22:00 UTC.
  assert.equal(departureDayBucketAt('2027-07-02', Date.parse('2027-07-01T22:00:00Z') / 1000), 'today');
  assert.equal(linkDomain('https://webshop.lakelucerne.ch/en/routing?fromStation=x&date=2026-12-30'), 'webshop.lakelucerne.ch');
  assert.equal(linkDomain('not a url'), undefined);
  // The exact trip: Swiss clock and calendar, across midnight and the clock changes.
  assert.deepEqual(exactTripTime(Date.parse('2026-12-29T23:05:00Z') / 1000), { departure_date: '2026-12-30', departure_time: '00:05' });
  assert.deepEqual(exactTripTime(Date.parse('2027-07-01T10:30:00Z') / 1000), { departure_date: '2027-07-01', departure_time: '12:30' });
  assert.equal(tripKurs(['000232', '233']), '232+233');
  assert.equal(tripKurs(['29']), '29');
  assert.equal(tripKurs(['29', '']), undefined);
  assert.equal(tripKurs([]), undefined);
});

test('the head script starts nothing before consent and checks its container id', () => {
  const script = consentHeadScript('GTM-ABC1234', {});
  assert.match(script, /analytics_storage['"]?\s*:\s*['"]denied/);
  assert.match(script, /ad_storage['"]?\s*:\s*['"]denied/);
  assert.match(script, /Europe\/Zurich/);
  assert.ok(script.indexOf("'default'") < script.indexOf('googletagmanager.com/gtm.js'), 'consent default before the loader');
  assert.throws(() => consentHeadScript('UA-123', {}));
  assert.throws(() => consentHeadScript('GTM-abc"</script>', {}));
});

test('the banner and the privacy notice speak every language', () => {
  for (const lang of UI_LANGS) {
    for (const [key, value] of Object.entries(CONSENT_TEXT[lang])) assert.ok(value.trim(), `banner ${lang}.${key}`);
    const base = PRIVACY[lang];
    const overlay = PRIVACY_ANALYTICS[lang];
    assert.equal(base.sections.length, 9, `${lang}: the overlay expects the nine sections of the English notice`);
    const merged = withAnalytics(base, overlay);
    assert.equal(merged.sections.length, 10);
    assert.equal(merged.sections[4], overlay.section);
    assert.deepEqual(merged.sections[2], base.sections[2]);
    const text = JSON.stringify(overlay);
    for (const fact of ['Google', 'www.googletagmanager.com', 'google-analytics.com', '_ga_5R0HC1C6VL', '13', '14', '{mail|info@lacusapp.ch}', '{fdpic|'])
      assert.ok(text.includes(fact), `${lang}: privacy overlay lacks ${fact}`);
    assert.ok(overlay.updated.includes('31'), `${lang}: the overlay's date is 31 December 2026 (the exact trip was added)`);
    assert.notEqual(overlay.updated, base.updated, `${lang}: the overlay needs its own date`);
  }
});
