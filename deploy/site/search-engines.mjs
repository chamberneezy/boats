// Search engines for lacusapp.ch (owner, 2026-12-13): what Search Console's web pages do, from here.
//
//   node deploy/site/search-engines.mjs notify     after a deploy (deploy/site/deploy.py runs it):
//                                                   IndexNow (Bing, Yandex, Seznam, Naver ...) gets
//                                                   every address in the live sitemap; Google gets
//                                                   the sitemap again
//   node deploy/site/search-engines.mjs index      Google's index status of every sitemap address
//                                                   (URL Inspection API, 2,000 a day per property)
//   node deploy/site/search-engines.mjs report [days]   top search terms and pages: clicks,
//                                                   impressions, click rate, position (default 28 days)
//   node deploy/site/search-engines.mjs sitemaps   the sitemaps Google has, and what it read
//
// Google: Search Console API with the owner's own Google sign-in on this machine (owner, 2026-12-14),
// made once with
//   gcloud auth application-default login --scopes=https://www.googleapis.com/auth/webmasters,https://www.googleapis.com/auth/cloud-platform
// The owner owns the https://lacusapp.ch/ property, so nothing in Search Console needs changing.
// (A service account was tried first: Search Console's "Add user" refuses it with "email not found".)
// The sign-in stays in gcloud's own folder on this machine, never in this repo. Google has no "please index this" for ordinary
// pages (its Indexing API is for job postings and livestreams only): the sitemap is the way.
// IndexNow: the key is the public file landing/public/<key>.txt, served at lacusapp.ch/<key>.txt.
// Nothing here sends anything but the site's own public addresses.

import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../..', import.meta.url).pathname;
const SITE = 'https://lacusapp.ch/';
const HOST = 'lacusapp.ch';
// Quota and billing for the API calls go to Lacus's one project, where the API is enabled.
const QUOTA_PROJECT = 'lacus-app-509713';
const GSC = 'https://searchconsole.googleapis.com';
const site = encodeURIComponent(SITE);

// ---- Helpers -----------------------------------------------------------------------------------

async function sitemapUrls() {
  const response = await fetch(`${SITE}sitemap.xml`);
  if (!response.ok) throw new Error(`sitemap.xml: HTTP ${response.status}`);
  return [...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
}

let token;
function googleToken() {
  token ??= execFileSync(
    'gcloud',
    ['auth', 'application-default', 'print-access-token'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim();
  return token;
}

async function google(method, path, body) {
  const response = await fetch(GSC + path, {
    method,
    headers: {
      Authorization: `Bearer ${googleToken()}`,
      'x-goog-user-project': QUOTA_PROJECT,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`Search Console ${method} ${path.split('?')[0]}: HTTP ${response.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}

const day = (offset) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const short = (url) => url.replace(SITE, '/');
const pad = (value, width) => String(value).padEnd(width).slice(0, width);
const padLeft = (value, width) => String(value).padStart(width);

// ---- Commands ----------------------------------------------------------------------------------

async function notify() {
  const urls = await sitemapUrls();

  // IndexNow: one call reaches every engine that takes part.
  const keyFile = readdirSync(join(ROOT, 'landing/public')).find((file) => /^[0-9a-f]{32}\.txt$/.test(file));
  if (!keyFile) throw new Error('IndexNow key file missing in landing/public');
  const key = keyFile.replace(/\.txt$/, '');
  const indexNow = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key, keyLocation: `${SITE}${keyFile}`, urlList: urls }),
  });
  // 200: accepted; 202: accepted, key still being checked (normal the first time).
  console.log(`IndexNow: ${urls.length} addresses, HTTP ${indexNow.status}${indexNow.ok ? '' : ` ${(await indexNow.text()).slice(0, 200)}`}`);

  // Google: the sitemap again, so it reads the new one soon.
  try {
    await google('PUT', `/webmasters/v3/sites/${site}/sitemaps/${encodeURIComponent(`${SITE}sitemap.xml`)}`);
    console.log('Google: sitemap.xml submitted');
  } catch (error) {
    console.log(`Google: sitemap not submitted (${error.message.split('\n')[0]})`);
  }
}

async function index() {
  const urls = await sitemapUrls();
  console.log(`${pad('Address', 42)} ${pad('Verdict', 8)} ${pad('Coverage', 40)} Last crawl`);
  // Google takes about 7 s per address, so ask 8 at a time (its limit is 600 a minute), print in order.
  const inspect = (url) => google('POST', '/v1/urlInspection/index:inspect', { inspectionUrl: url, siteUrl: SITE, languageCode: 'en' });
  const results = [];
  for (let i = 0; i < urls.length; i += 8) results.push(...(await Promise.all(urls.slice(i, i + 8).map(inspect))));
  const counts = {};
  for (const [i, url] of urls.entries()) {
    const status = results[i].inspectionResult?.indexStatusResult ?? {};
    counts[status.verdict] = (counts[status.verdict] ?? 0) + 1;
    const canonical = status.googleCanonical && status.googleCanonical !== url ? `  (Google's canonical: ${short(status.googleCanonical)})` : '';
    console.log(`${pad(short(url), 42)} ${pad(status.verdict ?? '-', 8)} ${pad(status.coverageState ?? '-', 40)} ${status.lastCrawlTime?.slice(0, 10) ?? '-'}${canonical}`);
  }
  console.log(`\n${Object.entries(counts).map(([verdict, n]) => `${verdict}: ${n}`).join(', ')}  (PASS = indexed)`);
}

async function report(days = 28) {
  // Search Console's data is about two to three days behind.
  const body = (dimension) => ({ startDate: day(-days - 3), endDate: day(-3), dimensions: [dimension], rowLimit: 25 });
  for (const dimension of ['query', 'page']) {
    const { rows = [] } = await google('POST', `/webmasters/v3/sites/${site}/searchAnalytics/query`, body(dimension));
    console.log(`\nTop ${dimension === 'query' ? 'search terms' : 'pages'}, ${day(-days - 3)} to ${day(-3)}`);
    if (!rows.length) {
      console.log('  no data yet');
      continue;
    }
    console.log(`  ${pad(dimension === 'query' ? 'Search term' : 'Page', 46)} ${padLeft('Clicks', 7)} ${padLeft('Shown', 7)} ${padLeft('Rate', 6)} ${padLeft('Pos.', 5)}`);
    for (const row of rows) {
      const name = dimension === 'page' ? short(row.keys[0]) : row.keys[0];
      console.log(`  ${pad(name, 46)} ${padLeft(row.clicks, 7)} ${padLeft(row.impressions, 7)} ${padLeft(`${(row.ctr * 100).toFixed(1)}%`, 6)} ${padLeft(row.position.toFixed(1), 5)}`);
    }
  }
}

async function sitemaps() {
  const { sitemap = [] } = await google('GET', `/webmasters/v3/sites/${site}/sitemaps`);
  for (const entry of sitemap) {
    const pages = entry.contents?.find((content) => content.type === 'web');
    console.log(`${short(entry.path)}: submitted ${entry.lastSubmitted?.slice(0, 10)}, read ${entry.lastDownloaded?.slice(0, 10) ?? '-'}, ${pages?.submitted ?? '?'} pages, ${entry.errors ?? 0} errors, ${entry.warnings ?? 0} warnings`);
  }
}

const [command, argument] = process.argv.slice(2);
const commands = { notify, index, report: () => report(Number(argument) || 28), sitemaps };
if (!commands[command]) {
  console.error('Usage: node deploy/site/search-engines.mjs notify | index | report [days] | sitemaps');
  process.exit(1);
}
try {
  await commands[command]();
} catch (error) {
  if (/application-default|gcloud|HTTP 40[13]/i.test(error.message)) {
    console.error(`No Search Console access for ${SITE}. Sign in once on this machine with the Google account that owns the property:\n  gcloud auth application-default login --scopes=https://www.googleapis.com/auth/webmasters,https://www.googleapis.com/auth/cloud-platform`);
  }
  console.error(error.message);
  process.exit(1);
}
