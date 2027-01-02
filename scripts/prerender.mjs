// Pre-rendering (2026-12-13): after `vite build`, open every public page of the built site in
// headless Chrome and save what it shows as that page's own HTML file, so search engines and AI
// crawlers get the text, title and description without running JavaScript, and GitHub Pages
// answers those addresses with 200 instead of the 404 redirect. The app still starts as before:
// React replaces the saved markup in #root with its own (same content) when the script runs.
//
// Pages: Home, /lakes, every lake guide, /schedules, Help, About, the legal notice, privacy, every
// lake's empty search, every pier's page and the guides' popular trips (src/places.ts). Trips, results
// and the account page are not pre-rendered (personal or time-bound); they still come through
// 404.html. Adds a canonical link, Open Graph tags, sitemap.xml and robots.txt.
//
// Languages (owner, 2026-12-13: the web will have several, for search engines and AI answers):
// every page has a `lang` and a `key` shared by its versions in other languages. English stays at
// the root; another language is a prefix (/de/..., LANGUAGES below). A page's versions link to each
// other with hreflang (plus x-default = English) and the sitemap lists them as alternates, so a new
// language is new content, not a change here. A lake guide in another language is
// src/content/lakes/<lake>.<lang>.md; addresses come from src/i18n/i18n.ts, as in the app.
//
// Needs Chrome or Chromium (CHROME=/path overrides; GitHub's ubuntu runners have google-chrome).
// SITE_URL sets the public address the canonical links and sitemap use: lacusapp.ch, also for the
// GitHub Pages copy, so search engines credit the domain. BASE_PATH and OUT_DIR as in vite.config.ts;
// PRERENDER_HOME=0 leaves Home out (it was the coming-soon page's until the site opened, 2026-12-16).
// No dependencies: Chrome is driven over the DevTools protocol with Node's own WebSocket.

import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { preview } from 'vite';
// The app's own table of languages, words and lake slugs (plain TypeScript, run by Node directly).
import { LANGS, LAKE_SLUGS, UI_LANGS, dirOf, htmlLangOf, guidePathIn, lakeInSentence, lakeNameIn, lakeSlugIn, lakesPathIn, pagePathIn, stringsFor } from '../src/i18n/i18n.ts';
import { UI } from '../src/i18n/ui.ts';
import { allPierPlaces, pierPagePath, pierPlace, popularRoutes, routePagePath } from '../src/places.ts';

const ROOT = new URL('..', import.meta.url).pathname;
const DIST = join(ROOT, process.env.OUT_DIR ?? 'dist');
const BASE = (process.env.BASE_PATH ?? '/boats/').replace(/\/$/, '');
const SITE_URL = (process.env.SITE_URL ?? 'https://lacusapp.ch').replace(/\/$/, '');
const RENDER_HOME = process.env.PRERENDER_HOME !== '0';
/** The build says noindex (the GitHub Pages copy, vite.config.ts): no canonical, sitemap or robots.txt. */
const NOINDEX = /<meta name="robots" content="noindex"/.test(readFileSync(join(DIST, 'index.html'), 'utf8'));
const PORT = 4179;

// ---- Faster lacusapp.ch deploys (owner, 2026-12-26) ---------------------------------------------
// 1. Stable code addresses: every saved page loads /app.js (a one-line loader of the build's hashed
//    entry) and /app.css (a copy of its stylesheet) instead of /assets/index-<hash>.*, so a code change
//    no longer changes all ~4,000 pages and the deploy uploads only pages whose words changed.
// 2. Pier and route pages (about 3,500 of them, dated with the day's boats) are kept from an earlier
//    full render in .site-cache/ for up to PLACES_MAX_AGE_DAYS and redrawn only then, when new ones
//    appear, or with SITE_PLACES=render. Visitors get live data either way (the page reads the bucket).
// Only for the lacusapp.ch build; the noindex GitHub Pages copy is built as before.
const SHELL = readFileSync(join(DIST, 'index.html'), 'utf8');
const ENTRY_JS = /<script type="module"[^>]*src="([^"]+\.js)"/.exec(SHELL)?.[1];
const ENTRY_CSS = /<link rel="stylesheet"[^>]*href="([^"]+\.css)"/.exec(SHELL)?.[1];
const STABLE = !NOINDEX && Boolean(ENTRY_JS && ENTRY_CSS);
const stableAssets = (html) => (STABLE ? html.split(ENTRY_JS).join(`${BASE}/app.js`).split(ENTRY_CSS).join(`${BASE}/app.css`) : html);
const PLACES_CACHE = join(ROOT, '.site-cache', 'places');
const PLACES_STAMP = join(ROOT, '.site-cache', 'places.json');
const PLACES_MAX_AGE_DAYS = 7;
const isPlace = (page) => page.key.startsWith('pier:') || page.key.startsWith('route:');
/** Languages the web can be published in, English first (the default and x-default). */
const LANGUAGES = [...LANGS];

// ---- Pages -------------------------------------------------------------------------------------

const directory = JSON.parse(readFileSync(join(ROOT, 'src/data/directory.json'), 'utf8'));
const lakeIds = directory.lakes.map((lake) => lake.id);
/** The date a file last changed in git, for the sitemap; null outside a git checkout. */
function lastCommitDate(path) {
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', path], { cwd: ROOT, encoding: 'utf8' }).trim();
    return out || null;
  } catch {
    return null;
  }
}

/** The date a file first came into git (a guide's publication date); null outside a git checkout. */
function firstCommitDate(path) {
  try {
    const out = execFileSync('git', ['log', '--diff-filter=A', '--follow', '--format=%cs', '--', path], { cwd: ROOT, encoding: 'utf8' }).trim();
    return out.split('\n').pop() || null;
  } catch {
    return null;
  }
}

/** Every guide file: src/content/lakes/<lake>.<lang>.md. A translation counts once it has its
 *  description header (the app's rule in src/guides/guides.ts). */
const guides = readdirSync(join(ROOT, 'src/content/lakes')).flatMap((file) => {
  const match = file.match(/^([\w-]+)\.(\w+)\.md$/);
  if (!match || !LANGUAGES.includes(match[2]) || !LAKE_SLUGS[match[1]]) return [];
  const raw = readFileSync(join(ROOT, 'src/content/lakes', file), 'utf8');
  if (match[2] !== 'en' && !/^---\n[\s\S]*?^description:/m.test(raw)) return [];
  return [{ lakeId: match[1], lang: match[2], file: `src/content/lakes/${file}` }];
});
const guideLangs = LANGUAGES.filter((lang) => guides.some((guide) => guide.lang === lang));
/** The routes with a page: the English guides' popular trips, both ways (the app's own rule). */
const routes = popularRoutes(
  guides
    .filter((guide) => guide.lang === 'en')
    .map(({ lakeId, file }) => ({ lakeId, markdown: readFileSync(join(ROOT, file), 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '') })),
);

/** The file a page is saved as: /de/see/vierwaldstaettersee -> de/see/vierwaldstaettersee.html. */
/** Home's address in a language, as src/siteHome.ts (which reads Vite's env, so is not imported here). */
const homePathIn = (lang) => (lang === 'en' ? '/' : `/${lang}`);
const fileFor = (path) => (path === '/' ? 'index.html' : `${path.slice(1)}.html`);

const pages = [
  // Home is in the sitemap either way.
  // Home in every language (2026-12-24): /, /de, /fr, /it, /gsw (src/siteHome.ts homePathIn); a
  // language's Home also as <lang>/index.html, since its other pages live in a folder of that name.
  ...LANGUAGES.map((lang) => ({
    key: 'home',
    lang,
    path: homePathIn(lang),
    alsoIndex: lang !== 'en',
    image: '/og-image.jpg',
    priority: '1.0',
    skipRender: !RENDER_HOME,
  })),
  // An overview also as <dir>/index.html: its guides live in a folder of the same name.
  ...guideLangs.map((lang) => ({ key: 'lakes', lang, path: lakesPathIn(lang), alsoIndex: true, priority: '0.9' })),
  ...guides.map(({ lakeId, lang, file }) => ({
    key: `guide:${lakeId}`,
    lakeId,
    lang,
    path: guidePathIn(lakeId, lang),
    image: `/lakes/${lakeId}.jpg`,
    lastmod: lastCommitDate(file),
    published: firstCommitDate(file),
    priority: '0.9',
  })),
  // Timetables, Help, About and each lake's empty search, in every language the site's own words are
  // in (/schedules, /de/fahrplaene, /fr/aide, /it/ricerca/lago-maggiore ...).
  ...UI_LANGS.flatMap((lang) => [
    { key: 'schedules', lang, path: pagePathIn('schedules', lang), priority: '0.6' },
    { key: 'help', lang, path: pagePathIn('help', lang), priority: '0.5', lastmod: lastCommitDate('src/pages/infoContent.ts') },
    { key: 'about', lang, path: pagePathIn('about', lang), priority: '0.4', lastmod: lastCommitDate('src/pages/infoContent.ts') },
    ...lakeIds.map((id) => ({
      key: `search:${id}`,
      lakeId: id,
      lang,
      path: `${pagePathIn('search', lang)}/${lakeSlugIn(id, lang)}`,
      image: `/lakes/${id}.jpg`,
      priority: '0.7',
    })),
  ]),
  // Legal notice and privacy, and a page per pier and per popular trip (src/places.ts, 2026-12-18).
  ...UI_LANGS.flatMap((lang) => [
    { key: 'legal', lang, path: pagePathIn('legal', lang), priority: '0.2', lastmod: lastCommitDate('src/pages/legalContent.ts') },
    { key: 'privacy', lang, path: pagePathIn('privacy', lang), priority: '0.2', lastmod: lastCommitDate('src/pages/legalContent.ts') },
    // The planner (2026-12-26): every guide's popular trips side by side.
    { key: 'planner', lang, path: pagePathIn('planner', lang), image: '/og-image.jpg', priority: '0.8' },
    ...allPierPlaces().map((place) => ({
      key: `pier:${place.id}`,
      lakeId: place.lakeIds[0],
      lang,
      path: pierPagePath(place.id, lang),
      image: `/lakes/${place.lakeIds[0]}.jpg`,
      priority: '0.6',
    })),
    ...routes.map((route) => ({
      key: `route:${route.from}:${route.to}`,
      lakeId: route.lakeId,
      lang,
      path: routePagePath(route.from, route.to, lang),
      image: `/lakes/${route.lakeId}.jpg`,
      priority: '0.6',
    })),
  ]),
].map((page) => ({ ...page, file: fileFor(page.path), alsoFile: page.alsoIndex ? `${page.path.slice(1)}/index.html` : undefined }));

// ---- Chrome over the DevTools protocol ---------------------------------------------------------

function findChrome() {
  const candidates = [process.env.CHROME, 'chromium', 'google-chrome', 'google-chrome-stable', 'chromium-browser'].filter(Boolean);
  for (const name of candidates) {
    try {
      execFileSync('sh', ['-c', `command -v "${name}"`], { stdio: 'ignore' });
      return name;
    } catch {
      /* next */
    }
  }
  throw new Error('prerender: no Chrome or Chromium found (set CHROME=/path/to/chrome)');
}

async function launchChrome() {
  const profile = mkdtempSync(join(tmpdir(), 'lacus-prerender-'));
  const args = [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--disable-extensions',
    '--mute-audio',
    '--window-size=1280,900',
  ];
  if (process.env.CI) args.push('--no-sandbox');
  const proc = spawn(findChrome(), [...args, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((resolve, reject) => {
    let buffer = '';
    const timer = setTimeout(() => reject(new Error('prerender: Chrome did not start')), 30_000);
    proc.stderr.on('data', (chunk) => {
      buffer += chunk;
      const match = buffer.match(/DevTools listening on (ws:\/\/\S+)/);
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
    proc.on('exit', (code) => reject(new Error(`prerender: Chrome exited (${code})`)));
  });
  // Wait for Chrome to exit before removing its profile (it may still be writing to it); a
  // leftover temporary folder must never fail the build.
  const close = async () => {
    const exited = new Promise((resolve) => (proc.exitCode !== null ? resolve() : proc.once('exit', resolve)));
    proc.kill();
    await Promise.race([exited, wait(5000)]);
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch (error) {
      console.warn(`prerender: could not remove ${profile} (${error.code})`);
    }
  };
  return { wsUrl, close };
}

/** One DevTools connection: send(method, params, sessionId) and wait for events. */
async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('prerender: cannot connect to Chrome'));
  });
  let nextId = 1;
  const pending = new Map();
  const listeners = new Set();
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(`${message.error.message}`));
      else resolve(message.result);
    } else if (message.method) {
      for (const listener of listeners) listener(message);
    }
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  const on = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return { send, on, close: () => ws.close() };
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Runs in the page: a copy of the document with only what belongs in a static file.
const SNAPSHOT = `(() => {
  const doc = document.documentElement.cloneNode(true);
  const body = doc.querySelector('body');
  // Keep #root and the scripts; anything a component put straight into <body> (portals, sheets)
  // would otherwise stay on the page as a copy after React starts.
  for (const child of [...body.children]) {
    if (child.id !== 'root' && child.tagName !== 'SCRIPT') child.remove();
  }
  // The 3D maps load when React draws them; a frame in the saved file would load them twice.
  for (const frame of doc.querySelectorAll('iframe')) frame.removeAttribute('src');
  const description = document.querySelector('meta[name="description"]')?.content ?? '';
  return JSON.stringify({
    html: '<!doctype html>\\n' + doc.outerHTML,
    title: document.title,
    description,
    h1: document.querySelector('#root h1')?.textContent?.trim() ?? '',
    textLength: document.querySelector('#root')?.innerText?.length ?? 0,
  });
})()`;

async function capture(cdp, url) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => cdp.send(method, params, sessionId);
  let inflight = 0;
  let lastActivity = Date.now();
  let loaded = false;
  const off = cdp.on((message) => {
    if (message.sessionId !== sessionId) return;
    if (message.method === 'Network.requestWillBeSent') inflight++;
    if (message.method === 'Network.loadingFinished' || message.method === 'Network.loadingFailed') inflight = Math.max(0, inflight - 1);
    if (message.method.startsWith('Network.')) lastActivity = Date.now();
    if (message.method === 'Page.loadEventFired') loaded = true;
  });
  try {
    await send('Page.enable');
    await send('Network.enable');
    // The 3D relief pages and three.js are not part of the text; skip them. Analytics never runs in the
    // pre-render (src/analytics): the flag stops the consent script and the app's dataLayer code, and
    // Google's tag hosts are blocked as well, so no build sends page views or bakes GTM into a page.
    await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__LACUS_PRERENDER__ = true;' });
    await send('Network.setBlockedURLs', { urls: ['*/hero/*.html', '*unpkg.com*', '*googletagmanager.com*', '*google-analytics.com*'] });
    await send('Page.navigate', { url });
    const deadline = Date.now() + 20_000;
    // Loaded, and the network quiet for a moment (the data packages fetched).
    while (Date.now() < deadline && !(loaded && inflight === 0 && Date.now() - lastActivity > 1000)) await wait(100);
    await wait(300);
    const { result } = await send('Runtime.evaluate', { expression: SNAPSHOT, returnByValue: true });
    return JSON.parse(result.value);
  } finally {
    off();
    await cdp.send('Target.closeTarget', { targetId }).catch(() => {});
  }
}

// ---- Head tags ---------------------------------------------------------------------------------

const escapeAttr = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const pageUrl = (page) => SITE_URL + (page.path === '/' ? '/' : page.path);

/** The page's versions in every language (itself included), English first. */
const versionsOf = (page) =>
  pages.filter((other) => other.key === page.key).sort((a, b) => LANGUAGES.indexOf(a.lang) - LANGUAGES.indexOf(b.lang));

/** hreflang links, only when the page exists in more than one language. Google takes two-letter
 *  language codes only, so Swiss German (gsw) pages stand alone (they are in the sitemap). */
function alternates(page) {
  if (page.lang.length !== 2) return [];
  const versions = versionsOf(page).filter((version) => version.lang.length === 2);
  if (versions.length < 2) return [];
  const english = versions.find((version) => version.lang === 'en') ?? versions[0];
  return [
    ...versions.map((version) => ({ lang: htmlLangOf(version.lang), url: pageUrl(version) })),
    { lang: 'x-default', url: pageUrl(english) },
  ];
}

// ---- Structured data (schema.org) -------------------------------------------------------------

const ORGANIZATION = { '@type': 'Organization', '@id': `${SITE_URL}/#organization`, name: 'Lacus', url: `${SITE_URL}/`, logo: `${SITE_URL}/apple-touch-icon.png` };

/** Where a page sits in the site, for the breadcrumb search engines show: Lacus › section › page. */
function breadcrumbs(page, h1) {
  const t = stringsFor(page.lang);
  const overview = { name: t.allLakes, url: SITE_URL + lakesPathIn(page.lang) };
  const trail = [{ name: 'Lacus', url: SITE_URL + homePathIn(page.lang) }];
  const ui = UI[page.lang] ?? UI.de; // Swiss German pages use Standard German words
  if (page.key === 'lakes') trail.push(overview);
  else if (page.key.startsWith('guide:')) trail.push(overview, { name: lakeNameIn(page.lakeId, page.lang), url: pageUrl(page) });
  else if (page.key.startsWith('search:')) trail.push({ name: `${ui.navSearch}, ${lakeInSentence(lakeNameIn(page.lakeId, page.lang), page.lang)}`, url: pageUrl(page) });
  else if (page.key === 'schedules') trail.push({ name: ui.navTimetables, url: pageUrl(page) });
  else if (page.key === 'help') trail.push({ name: ui.navHelp, url: pageUrl(page) });
  else if (page.key === 'about') trail.push({ name: ui.navAbout, url: pageUrl(page) });
  else if (page.key === 'legal') trail.push({ name: ui.navLegal, url: pageUrl(page) });
  else if (page.key === 'privacy') trail.push({ name: ui.navPrivacy, url: pageUrl(page) });
  else if (page.key.startsWith('pier:') || page.key.startsWith('route:')) {
    // Lacus › Lake guides › the lake › the pier or the trip.
    trail.push(overview, { name: lakeNameIn(page.lakeId, page.lang), url: SITE_URL + guidePathIn(page.lakeId, page.lang) });
    const name = page.key.startsWith('pier:') ? pierPlace(page.key.slice(5))?.name : h1;
    trail.push({ name: name || h1, url: pageUrl(page) });
  }
  else trail.push({ name: h1, url: pageUrl(page) });
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((crumb, i) => ({ '@type': 'ListItem', position: i + 1, name: crumb.name, item: crumb.url })),
  };
}

/** The page's own JSON-LD: breadcrumbs everywhere, and for a guide an Article about its lake. */
function structuredData(page, { title, description, h1 }) {
  // Home defines the Organization and the WebSite every other page refers to; it needs no breadcrumbs.
  const graph = page.key === 'home' ? [] : [breadcrumbs(page, h1)];
  if (page.key === 'home') {
    graph.push(
      {
        ...ORGANIZATION,
        description: 'Lacus makes boat timetables for the twelve big Swiss lakes: every public boat, every pier, and the special cruises.',
        areaServed: { '@type': 'Country', name: 'Switzerland' },
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: 'Lacus',
        url: `${SITE_URL}/`,
        description: 'Boat timetables for every Swiss lake: every pier, every boat, on all twelve lakes.',
        publisher: { '@id': ORGANIZATION['@id'] },
        inLanguage: ['en', 'de', 'fr', 'it', 'ar', 'ja', 'zh-Hans', 'hi'],
      },
    );
  }
  if (page.key.startsWith('guide:')) {
    graph.push({
      '@type': 'Article',
      headline: h1 || title,
      description: description || undefined,
      inLanguage: htmlLangOf(page.lang),
      url: pageUrl(page),
      mainEntityOfPage: pageUrl(page),
      image: page.image && existsSync(join(DIST, page.image)) ? SITE_URL + page.image : undefined,
      datePublished: page.published ?? undefined,
      dateModified: page.lastmod ?? page.published ?? undefined,
      author: ORGANIZATION,
      publisher: ORGANIZATION,
      about: { '@type': 'LakeBodyOfWater', name: lakeNameIn(page.lakeId, 'en') },
    });
  } else if (page.key === 'about') {
    graph.push({ '@type': 'AboutPage', url: pageUrl(page), name: title, description: description || undefined, about: ORGANIZATION });
  }
  // `</` cannot end the script early.
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/<\//g, '<\\/');
}

function withHeadTags(html, page, { title, description, h1 }) {
  const url = pageUrl(page);
  const tags = [
    // A noindex copy (GitHub Pages) names no canonical or language versions: it is not to be found.
    !NOINDEX && `<link rel="canonical" href="${escapeAttr(url)}" />`,
    ...(NOINDEX ? [] : alternates(page)).map((alt) => `<link rel="alternate" hreflang="${alt.lang}" href="${escapeAttr(alt.url)}" />`),
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Lacus" />`,
    `<meta property="og:locale" content="${{ en: 'en_GB', de: 'de_CH', fr: 'fr_CH', it: 'it_CH', gsw: 'de_CH', ar: 'ar_AR', ja: 'ja_JP', zh: 'zh_CN', hi: 'hi_IN' }[page.lang] ?? page.lang}" />`,
    `<meta property="og:title" content="${escapeAttr(title)}" />`,
    description && `<meta property="og:description" content="${escapeAttr(description)}" />`,
    `<meta property="og:url" content="${escapeAttr(url)}" />`,
    page.image && existsSync(join(DIST, page.image)) && `<meta property="og:image" content="${escapeAttr(SITE_URL + page.image)}" />`,
    `<meta name="twitter:card" content="${page.image ? 'summary_large_image' : 'summary'}" />`,
    // Not on the noindex copy: it is not to be found, so it describes nothing to search engines.
    !NOINDEX && `<script type="application/ld+json">${structuredData(page, { title, description, h1 })}</script>`,
  ].filter(Boolean);
  return html
    .replace(/<html lang="[^"]*"( dir="[^"]*")?/, `<html lang="${htmlLangOf(page.lang)}" dir="${dirOf(page.lang)}"`)
    // A function, so a `$` in a title or description is not read as a replacement pattern.
    .replace('</head>', () => `    ${tags.join('\n    ')}\n  </head>`);
}

// ---- Run ---------------------------------------------------------------------------------------

if (process.env.SKIP_PRERENDER) {
  console.log('prerender: skipped (SKIP_PRERENDER)');
  process.exit(0);
}

// Reuse the cached pier and route pages while they are fresh (a full site build, not PRERENDER_ONLY).
const placesStamp = existsSync(PLACES_STAMP) ? JSON.parse(readFileSync(PLACES_STAMP, 'utf8')) : null;
const REUSE_PLACES =
  STABLE &&
  !process.env.PRERENDER_ONLY &&
  process.env.SITE_PLACES !== 'render' &&
  Boolean(placesStamp) &&
  (Date.now() - Date.parse(placesStamp.date)) / 86_400_000 < PLACES_MAX_AGE_DAYS;

const server = await preview({ root: ROOT, base: `${BASE}/`, logLevel: 'warn', preview: { port: PORT, strictPort: true, open: false } });
const chrome = await launchChrome();
const cdp = await connect(chrome.wsUrl);
const results = [];
let failed = false;
try {
  // All pages are captured from the plain app first, then written, so no capture sees another's file.
  // Several at once (PRERENDER_TABS, default 6): about 2,000 pages since the pier and route pages.
  // PRERENDER_ONLY=pier:,route:,... re-renders only the pages whose key starts with one of these
  // (for a quick check of a few pages); everything else is left as is.
  const only = (process.env.PRERENDER_ONLY ?? '').split(',').filter(Boolean);
  const queue = pages.filter(
    (page) => !page.skipRender && (!only.length || only.some((prefix) => page.key.startsWith(prefix))) && !(REUSE_PLACES && isPlace(page) && existsSync(join(PLACES_CACHE, page.file))),
  );
  if (REUSE_PLACES) console.log(`prerender: pier and route pages kept from ${placesStamp.date} (redrawn after ${PLACES_MAX_AGE_DAYS} days, or SITE_PLACES=render)`);
  // Twelve at once on this machine (12 cores: a full build 18 min -> about 10), six on GitHub's 4-core
  // runners as before; PRERENDER_TABS overrides.
  const tabs = Math.max(1, Number(process.env.PRERENDER_TABS ?? Math.min(12, Math.max(6, availableParallelism()))));
  const worker = async () => {
    for (let page = queue.shift(); page; page = queue.shift()) {
      const snapshot = await capture(cdp, `http://localhost:${PORT}${BASE}${page.path}`);
      const ok = snapshot.title && snapshot.h1 && snapshot.textLength > 200;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${page.path.padEnd(28)} ${snapshot.title}  (h1: ${snapshot.h1 || '-'}, ${snapshot.textLength} chars)`);
      if (!ok) failed = true;
      results.push({ page, snapshot });
    }
  };
  await Promise.all(Array.from({ length: tabs }, worker));
} finally {
  cdp.close();
  await chrome.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
if (failed) {
  console.error('prerender: a page came out empty; nothing written');
  process.exit(1);
}

const ONLY = Boolean(process.env.PRERENDER_ONLY);

// The app's empty start page, before Home's snapshot takes index.html: lacusapp.ch serves it for
// every address without a file of its own (trips, searches with their piers), never to be indexed.
if (!NOINDEX && !ONLY) {
  const shell = readFileSync(join(DIST, 'index.html'), 'utf8');
  writeFileSync(join(DIST, 'app.html'), stableAssets(shell).replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n    <meta name="robots" content="noindex" />'));
}

for (const { page, snapshot } of results) {
  const html = stableAssets(withHeadTags(snapshot.html, page, snapshot));
  for (const file of [page.file, page.alsoFile].filter(Boolean)) {
    mkdirSync(dirname(join(DIST, file)), { recursive: true });
    writeFileSync(join(DIST, file), html);
    // Keep pier and route pages for the next deploys.
    if (STABLE && isPlace(page)) {
      mkdirSync(dirname(join(PLACES_CACHE, file)), { recursive: true });
      writeFileSync(join(PLACES_CACHE, file), html);
    }
  }
}
if (STABLE) {
  // The stable loader and stylesheet the saved pages point at (see above).
  writeFileSync(join(DIST, 'app.js'), `import ${JSON.stringify(ENTRY_JS)};\n`);
  writeFileSync(join(DIST, 'app.css'), readFileSync(join(DIST, ENTRY_CSS.slice(BASE.length + 1))));
  if (REUSE_PLACES) {
    let kept = 0;
    for (const page of pages.filter(isPlace)) {
      for (const file of [page.file, page.alsoFile].filter(Boolean)) {
        if (existsSync(join(DIST, file)) || !existsSync(join(PLACES_CACHE, file))) continue;
        mkdirSync(dirname(join(DIST, file)), { recursive: true });
        writeFileSync(join(DIST, file), readFileSync(join(PLACES_CACHE, file)));
        kept++;
      }
    }
    console.log(`prerender: ${kept} pier and route pages kept from ${placesStamp.date}`);
  } else if (!process.env.PRERENDER_ONLY) {
    mkdirSync(dirname(PLACES_STAMP), { recursive: true });
    writeFileSync(PLACES_STAMP, `${JSON.stringify({ date: new Date().toISOString() })}\n`);
  }
}

// The files written (PRERENDER_LIST=path), for a refresh that publishes only those.
if (process.env.PRERENDER_LIST) {
  writeFileSync(process.env.PRERENDER_LIST, JSON.stringify(results.flatMap(({ page }) => [page.file, page.alsoFile].filter(Boolean))));
}
if (ONLY) {
  console.log(`prerender: ${results.length} pages re-rendered (PRERENDER_ONLY), sitemap left as is`);
  process.exit(0);
}

if (NOINDEX) {
  console.log(`prerender: ${results.length} pages, noindex (GitHub Pages copy): no sitemap or robots.txt`);
  process.exit(0);
}

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ...pages.map((page) =>
    [
      '  <url>',
      `    <loc>${pageUrl(page)}</loc>`,
      ...alternates(page).map((alt) => `    <xhtml:link rel="alternate" hreflang="${alt.lang}" href="${alt.url}" />`),
      page.lastmod && `    <lastmod>${page.lastmod}</lastmod>`,
      `    <priority>${page.priority}</priority>`,
      '  </url>',
    ]
      .filter(Boolean)
      .join('\n'),
  ),
  '</urlset>',
  '',
].join('\n');
writeFileSync(join(DIST, 'sitemap.xml'), sitemap);
writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
console.log(`prerender: ${results.length} pages, sitemap.xml, robots.txt (${SITE_URL})`);
