// The web's GTM container as code (GA4 measurement plan, "Web: dataLayer and GTM container"), built
// from src/analytics/events.ts so the two cannot drift: one GA4 event tag per web event, each fired by
// its own trigger (`CE - <event_name>` for what the page pushes; scroll depth, element visibility and
// link clicks for what GTM sees by itself), with exactly that event's parameters as Data Layer
// Variable rows. `npm run build:gtm` writes analytics/gtm/container.json in GTM's export format, for
// Admin > Import Container; `npm run test:analytics` fails when the file and events.ts differ.
// Once the container lives in GTM, the plan has its export committed instead, and the same test
// keeps checking it.
import {
  EVENTS,
  GTM_ADDS,
  LAKE_REGION_BY_LAKE,
  PAGE_CONTEXT,
  eventParamNames,
  type EventName,
} from '../src/analytics/events.ts';

/** The web stream's measurement ID (public by nature: it is in every page that loads the tag). */
export const GA4_WEB_MEASUREMENT_ID = 'G-5R0HC1C6VL';
/** The test property "Lacus test" (web stream for localhost and the Firebase preview hosts). */
export const GA4_TEST_MEASUREMENT_ID: string | null = 'G-T4H1RD9R49';
/** Hosts whose statistics go to the test property (local dev and Firebase preview channels). */
const TEST_HOST_PATTERNS = ['^localhost$', '\\.web\\.app$', '\\.firebaseapp\\.com$'];
/** Replaced by the real container id on import (the plan keeps VITE_GTM_ID as the switch). */
export const GTM_PUBLIC_ID = 'GTM-PW3KCCZ2';

export const SCROLL_PAGE_TYPES = ['home', 'lakes', 'lake', 'pier', 'route', 'planner', 'help'] as const;
export const VIEW_ATTRIBUTES = ['data-track-view', 'data-content-id', 'data-ui-location', 'data-result-position', 'data-lake-id', 'data-link-type'] as const;

type P = Record<string, unknown>;
const tpl = (key: string, value: string): P => ({ type: 'TEMPLATE', key, value });
const bool = (key: string, value: boolean): P => ({ type: 'BOOLEAN', key, value: String(value) });
const int = (key: string, value: number): P => ({ type: 'INTEGER', key, value: String(value) });
const row = (pairs: [string, string][]): P => ({ type: 'MAP', map: pairs.map(([key, value]) => tpl(key, value)) });
const list = (key: string, rows: P[]): P => ({ type: 'LIST', key, list: rows });
const settingsRows = (key: string, rows: [string, string][]) => list(key, rows.map(([parameter, value]) => row([['parameter', parameter], ['parameterValue', value]])));

export const FOLDERS = ['10 Google tag', '20 Search and trips', '30 Handoffs', '40 Content and engagement', '50 Site', '60 Data layer variables', '70 Lookups and settings', '90 QA'] as const;
type Folder = (typeof FOLDERS)[number];

const FOLDER_OF: Partial<Record<EventName, Folder>> = {
  page_view: '50 Site',
  search: '20 Search and trips',
  select_pier: '20 Search and trips',
  load_more_results: '20 Search and trips',
  select_content: '20 Search and trips',
  click_ticket_shop: '30 Handoffs',
  click_water_taxi_contact: '30 Handoffs',
  click_app_store: '30 Handoffs',
  click_external_link: '30 Handoffs',
  view_content: '40 Content and engagement',
  scroll: '40 Content and engagement',
  select_link: '40 Content and engagement',
  select_filter: '40 Content and engagement',
  open_menu: '40 Content and engagement',
  open_lake_map: '40 Content and engagement',
  open_pier_map: '40 Content and engagement',
  change_language: '50 Site',
  page_not_found: '50 Site',
  data_load_failed: '90 QA',
  web_vital_measured: '90 QA',
};

/** The web events, in catalogue order. */
export const webEvents = (): EventName[] => (Object.keys(EVENTS) as EventName[]).filter((name) => (EVENTS[name].platforms as readonly string[]).includes('web'));

/** Page context keys GTM's `ESV - enrichment` reads from `page.*` (seven). */
export const pageContextKeys = (): string[] => Object.keys(PAGE_CONTEXT);

/** The parameter rows a web event's tag carries (beside the two settings variables). */
export function tagParamKeys(name: EventName): string[] {
  const own = eventParamNames(name).filter((key) => !(name === 'page_view' && pageContextKeys().includes(key)));
  const extras: string[] = [];
  if ((GTM_ADDS.timeOnPage as readonly string[]).includes(name) && !own.includes('time_on_page_ms')) extras.push('time_on_page_ms');
  if (name === 'page_view') extras.push(...GTM_ADDS.pageViewOnly);
  return [...own, ...extras];
}

export function triggerNameOf(name: EventName): string {
  if (name === 'scroll') return 'SD - content pages';
  if (name === 'view_content') return 'EV - data-track-view';
  if (name === 'click_external_link') return 'LC - outbound links';
  return `CE - ${name}`;
}

/** Where a tag row's value comes from. */
function valueOf(name: EventName, key: string): string {
  if (key === 'time_on_page_ms') return '{{TPL - time_on_page_ms}}';
  if (key === 'container_version') return '{{Container Version}}';
  if (name === 'page_view') return `{{DLV - page.${key}}}`;
  if (name === 'scroll' && key === 'percent_scrolled') return '{{Scroll Depth Threshold}}';
  if (name === 'click_external_link') {
    if (key === 'link_domain') return '{{URL - click hostname}}';
    if (key === 'link_type') return '{{RT - data-link-type if set}}';
    if (key === 'lake_id') return '{{DLV - page.lake_id}}';
  }
  if (name === 'view_content') {
    if (key === 'content_type') return '{{RT - data-track-view if set}}';
    if (key === 'content_id') return '{{RT - data-content-id if set}}';
    if (key === 'ui_location') return '{{RT - data-ui-location if set}}';
    if (key === 'result_position') return '{{RT - data-result-position if set}}';
    if (key === 'lake_id') return '{{RT - data-lake-id if set}}';
  }
  return `{{DLV - event_params.${key}}}`;
}

// The sandboxed template behind `TPL - time_on_page_ms`: milliseconds since the last page_view.
const TIME_ON_PAGE_TEMPLATE = `___INFO___

{
  "type": "MACRO",
  "id": "cvt_temp_public_id",
  "version": 1,
  "displayName": "Lacus - time on page (ms)",
  "description": "Milliseconds since the last page_view (page.page_view_at).",
  "containerContexts": ["WEB"]
}


___TEMPLATE_PARAMETERS___

[]


___SANDBOXED_JS_FOR_WEB_TEMPLATE___

const copyFromDataLayer = require('copyFromDataLayer');
const getTimestampMillis = require('getTimestampMillis');
const at = copyFromDataLayer('page.page_view_at', 2);
if (!at) return undefined;
return getTimestampMillis() - at;


___WEB_PERMISSIONS___

[
  {
    "instance": {
      "key": { "publicId": "read_data_layer", "versionId": "1" },
      "param": [
        { "key": "allowedKeys", "value": { "type": 1, "string": "specific" } },
        { "key": "keyPatterns", "value": { "type": 2, "listItem": [{ "type": 1, "string": "page.page_view_at" }] } }
      ]
    },
    "isRequired": true
  }
]
`;

export function buildContainer(): Record<string, unknown> {
  let nextId = 1;
  const id = () => String(nextId++);
  // A custom template is referenced as cvt_<containerId>_<templateId>, both as in this file.
  const timeOnPageTemplateId = id();
  const folders = FOLDERS.map((folderName) => ({ accountId: '0', containerId: '0', folderId: id(), name: folderName }));
  const folderId = (folderName: Folder) => folders.find((folder) => folder.name === folderName)!.folderId;
  const variables: P[] = [];
  const triggers: P[] = [];
  const tags: P[] = [];
  const variable = (name: string, type: string, parameter: P[], folder: Folder) =>
    variables.push({ accountId: '0', containerId: '0', variableId: id(), name, type, parameter, parentFolderId: folderId(folder) });

  // ---- Variables
  const events = webEvents();
  const eventKeys = new Set<string>();
  // page.lake_id feeds the region lookup even where no tag sends it.
  const pageKeys = new Set<string>([...pageContextKeys(), 'lake_id']);
  for (const name of events) {
    for (const key of tagParamKeys(name)) {
      const source = valueOf(name, key);
      if (source.startsWith('{{DLV - event_params.')) eventKeys.add(key);
      if (source.startsWith('{{DLV - page.')) pageKeys.add(key);
    }
  }
  const dlv = (path: string) => variable(`DLV - ${path}`, 'v', [int('dataLayerVersion', 2), bool('setDefaultValue', false), tpl('name', path)], '60 Data layer variables');
  for (const key of [...pageKeys].sort()) dlv(`page.${key}`);
  for (const key of [...eventKeys].sort()) dlv(`event_params.${key}`);
  // A missing attribute reaches GA4 as an empty parameter (Preview, 2026-12-30; neither a default
  // value nor Format value helps). The tags read `RT - <attribute> if set` instead: it passes a
  // non-empty value through and is undefined otherwise, so GA4 gets no parameter at all.
  for (const attribute of VIEW_ATTRIBUTES) {
    variable(`AEV - ${attribute}`, 'aev', [tpl('varType', 'ATTRIBUTE'), tpl('attribute', attribute), bool('setDefaultValue', false)], '60 Data layer variables');
    variable(
      `RT - ${attribute} if set`,
      'remm',
      [
        tpl('input', `{{AEV - ${attribute}}}`),
        bool('fullMatch', true),
        bool('replaceAfterMatch', true),
        bool('ignoreCase', false),
        bool('setDefaultValue', false),
        list('map', [row([['key', '^(.+)$'], ['value', '$1']])]),
      ],
      '60 Data layer variables',
    );
  }

  // GTM has no built-in click hostname (the import refuses CLICK_URL_HOSTNAME): a URL variable over
  // the built-in Click URL gives the host only.
  variable(
    'URL - click hostname',
    'u',
    [tpl('component', 'HOST'), bool('stripWww', false), tpl('customUrlSource', '{{Click URL}}')],
    '70 Lookups and settings',
  );

  const hostRows: [string, string][] = [['^lacusapp\\.ch$', GA4_WEB_MEASUREMENT_ID]];
  if (GA4_TEST_MEASUREMENT_ID) for (const host of TEST_HOST_PATTERNS) hostRows.push([host, GA4_TEST_MEASUREMENT_ID]);
  variable(
    'RT - ga4 measurement id by hostname',
    'remm',
    [
      tpl('input', '{{Page Hostname}}'),
      bool('fullMatch', false),
      bool('replaceAfterMatch', false),
      bool('ignoreCase', true),
      bool('setDefaultValue', false),
      list('map', hostRows.map(([key, value]) => row([['key', key], ['value', value]]))),
    ],
    '70 Lookups and settings',
  );
  // `debug_mode` is true in Preview and on test hosts and absent everywhere else: Google treats any
  // value, false included, as debug, and the Developer filter would then delete production data.
  variable(
    'RT - debug_mode by hostname',
    'remm',
    [
      tpl('input', '{{Page Hostname}}'),
      bool('fullMatch', false),
      bool('replaceAfterMatch', false),
      bool('ignoreCase', true),
      bool('setDefaultValue', false),
      list('map', TEST_HOST_PATTERNS.map((key) => row([['key', key], ['value', 'true']]))),
    ],
    '70 Lookups and settings',
  );
  variable(
    'LT - debug_mode',
    'smm',
    [tpl('input', '{{Debug Mode}}'), bool('setDefaultValue', true), tpl('defaultValue', '{{RT - debug_mode by hostname}}'), list('map', [row([['key', 'true'], ['value', 'true']])])],
    '70 Lookups and settings',
  );
  const regionRows = Object.entries(LAKE_REGION_BY_LAKE).map(([key, value]) => row([['key', key], ['value', value]]));
  variable('LT - lake_region by page.lake_id', 'smm', [tpl('input', '{{DLV - page.lake_id}}'), bool('setDefaultValue', false), list('map', regionRows)], '70 Lookups and settings');
  variable(
    'LT - lake_region by lake_id',
    'smm',
    [tpl('input', '{{DLV - event_params.lake_id}}'), bool('setDefaultValue', true), tpl('defaultValue', '{{LT - lake_region by page.lake_id}}'), list('map', regionRows)],
    '70 Lookups and settings',
  );
  variable('TPL - time_on_page_ms', `cvt_0_${timeOnPageTemplateId}`, [], '70 Lookups and settings');
  // One event settings variable for every event tag: the page context plus enrichment. Inheriting
  // one settings variable from another did not apply in Preview (2026-12-30), so the rows are flat.
  variable(
    'ESV - enrichment',
    'gtes',
    [
      settingsRows('eventSettingsTable', [
        ...pageContextKeys().map((key): [string, string] => [key, `{{DLV - page.${key}}}`]),
        ['lake_region', '{{LT - lake_region by lake_id}}'],
        ['debug_mode', '{{LT - debug_mode}}'],
      ]),
    ],
    '70 Lookups and settings',
  );
  // The Google tag's settings sit on the tag itself: as a settings variable they did not apply in
  // Preview (2026-12-30: the tag sent its own page_view).
  const googleTagSettings = settingsRows('configSettingsTable', [
    ['send_page_view', 'false'],
    ['allow_google_signals', 'false'],
    ['allow_ad_personalization_signals', 'false'],
    // The plan's hard cap on the identifier's life: 13 months (395 days), not renewed on each visit.
    ['cookie_expires', String(395 * 86_400)],
    ['cookie_update', 'false'],
    ['debug_mode', '{{LT - debug_mode}}'],
  ]);

  // ---- Triggers
  const triggerIds = new Map<string, string>();
  const customEvent = (eventName: string, folder: Folder) => {
    const triggerId = id();
    const name = `CE - ${eventName}`;
    triggerIds.set(name, triggerId);
    triggers.push({
      accountId: '0',
      containerId: '0',
      triggerId,
      name,
      type: 'CUSTOM_EVENT',
      customEventFilter: [{ type: 'EQUALS', parameter: [tpl('arg0', '{{_event}}'), tpl('arg1', eventName)] }],
      parentFolderId: folderId(folder),
    });
  };
  for (const name of events) {
    const trigger = triggerNameOf(name);
    if (trigger.startsWith('CE - ')) customEvent(name, FOLDER_OF[name] ?? '50 Site');
  }
  const scrollId = id();
  triggerIds.set('SD - content pages', scrollId);
  triggers.push({
    accountId: '0',
    containerId: '0',
    triggerId: scrollId,
    name: 'SD - content pages',
    type: 'SCROLL_DEPTH',
    filter: [{ type: 'MATCH_REGEX', parameter: [tpl('arg0', '{{DLV - page.page_type}}'), tpl('arg1', `^(${SCROLL_PAGE_TYPES.join('|')})$`)] }],
    parameter: [
      bool('verticalThresholdOn', true),
      tpl('verticalThresholdUnits', 'PERCENT'),
      tpl('verticalThresholdsPercent', '25,50,75,90'),
      bool('horizontalThresholdOn', false),
      tpl('triggerStartOption', 'WINDOW_LOAD'),
    ],
    parentFolderId: folderId('40 Content and engagement'),
  });
  const visibilityId = id();
  triggerIds.set('EV - data-track-view', visibilityId);
  triggers.push({
    accountId: '0',
    containerId: '0',
    triggerId: visibilityId,
    name: 'EV - data-track-view',
    type: 'ELEMENT_VISIBILITY',
    parameter: [
      tpl('selectorType', 'CSS'),
      tpl('elementSelector', '[data-track-view]'),
      tpl('firingFrequency', 'ONCE_PER_ELEMENT'),
      bool('useDomChangeListener', true),
      bool('useOnScreenDuration', true),
      tpl('onScreenDuration', '1000'),
      tpl('onScreenRatio', '50'),
    ],
    parentFolderId: folderId('40 Content and engagement'),
  });
  const linkId = id();
  triggerIds.set('LC - outbound links', linkId);
  triggers.push({
    accountId: '0',
    containerId: '0',
    triggerId: linkId,
    name: 'LC - outbound links',
    type: 'LINK_CLICK',
    filter: [
      { type: 'MATCH_REGEX', parameter: [tpl('arg0', '{{URL - click hostname}}'), tpl('arg1', '.')] },
      { type: 'EQUALS', negate: true, parameter: [tpl('arg0', '{{URL - click hostname}}'), tpl('arg1', 'lacusapp.ch')] },
      { type: 'CSS_SELECTOR', negate: true, parameter: [tpl('arg0', '{{Click Element}}'), tpl('arg1', '[data-track], [data-track] *')] },
    ],
    parameter: [bool('waitForTags', false), bool('checkValidation', false)],
    parentFolderId: folderId('30 Handoffs'),
  });

  // ---- Tags
  const consent = { consentStatus: 'NEEDED', consentType: { type: 'LIST', list: [{ type: 'TEMPLATE', value: 'analytics_storage' }] } };
  // One Google tag per measurement ID, each with its ID written out and fired at Initialisation on
  // its own hosts. With the ID in a lookup variable, Preview (2026-12-30) showed GTM loading the
  // destination with default settings: a page_view of its own, 400-day cookies renewed on every
  // visit. Consent is always settled before gtm.js loads (src/analytics/headScript.ts), and the
  // consent check stays. The event tags still pick their destination by `RT - ga4 measurement id by
  // hostname`, which uses the same host patterns.
  const googleTags: [string, string, string][] = [['lacusapp.ch', GA4_WEB_MEASUREMENT_ID, '^lacusapp\\.ch$']];
  if (GA4_TEST_MEASUREMENT_ID) googleTags.push(['test hosts', GA4_TEST_MEASUREMENT_ID, TEST_HOST_PATTERNS.join('|')]);
  for (const [label, measurementId, hostPattern] of googleTags) {
    const triggerId = id();
    triggers.push({
      accountId: '0',
      containerId: '0',
      triggerId,
      name: `INIT - ${label}`,
      type: 'INIT',
      filter: [{ type: 'MATCH_REGEX', parameter: [tpl('arg0', '{{Page Hostname}}'), tpl('arg1', hostPattern), bool('ignore_case', true)] }],
      parentFolderId: folderId('10 Google tag'),
    });
    tags.push({
      accountId: '0',
      containerId: '0',
      tagId: id(),
      name: `GA4 - Google tag - ${label}`,
      type: 'googtag',
      parameter: [tpl('tagId', measurementId), googleTagSettings],
      firingTriggerId: [triggerId],
      tagFiringOption: 'ONCE_PER_LOAD',
      consentSettings: consent,
      parentFolderId: folderId('10 Google tag'),
    });
  }
  for (const name of events) {
    tags.push({
      accountId: '0',
      containerId: '0',
      tagId: id(),
      name: `GA4 - Event - ${name}`,
      type: 'gaawe',
      parameter: [
        bool('sendEcommerceData', false),
        tpl('eventName', name),
        tpl('measurementIdOverride', '{{RT - ga4 measurement id by hostname}}'),
        tpl('eventSettingsVariable', '{{ESV - enrichment}}'),
        settingsRows(
          'eventSettingsTable',
          tagParamKeys(name).map((key) => [key, valueOf(name, key)]),
        ),
      ],
      firingTriggerId: [triggerIds.get(triggerNameOf(name))],
      tagFiringOption: 'ONCE_PER_EVENT',
      consentSettings: consent,
      parentFolderId: folderId(FOLDER_OF[name] ?? '50 Site'),
    });
  }

  return {
    exportFormatVersion: 2,
    exportNote: 'Built from src/analytics/events.ts by `npm run build:gtm`; do not edit by hand.',
    containerVersion: {
      accountId: '0',
      containerId: '0',
      containerVersionId: '0',
      container: { accountId: '0', containerId: '0', name: 'lacusapp.ch', publicId: GTM_PUBLIC_ID, usageContext: ['WEB'] },
      folder: folders,
      tag: tags,
      trigger: triggers,
      variable: variables,
      builtInVariable: [
        ['EVENT', 'Event'],
        ['CONTAINER_ID', 'Container ID'],
        ['CONTAINER_VERSION', 'Container Version'],
        ['DEBUG_MODE', 'Debug Mode'],
        ['PAGE_HOSTNAME', 'Page Hostname'],
        ['PAGE_PATH', 'Page Path'],
        ['CLICK_URL', 'Click URL'],
        ['CLICK_ELEMENT', 'Click Element'],
        ['SCROLL_DEPTH_THRESHOLD', 'Scroll Depth Threshold'],
        ['ELEMENT_VISIBILITY_RATIO', 'Percent Visible'],
      ].map(([type, name]) => ({ accountId: '0', containerId: '0', type, name })),
      customTemplate: [
        {
          accountId: '0',
          containerId: '0',
          templateId: timeOnPageTemplateId,
          name: 'Lacus - time on page (ms)',
          templateData: TIME_ON_PAGE_TEMPLATE,
        },
      ],
    },
  };
}
