// lacusapp.ch (owner, 2026-12-16: the site is open; Home at the root, the apps "coming soon"). Run by
// `npm run build:site` after the app is built and pre-rendered into dist-site/ (base /); the
// pre-render has already saved Home as index.html and the app's empty start page as app.html, which
// Firebase Hosting serves for every address without a file of its own (deploy/site/deploy.py).
// This adds what lives in landing/public: the share image, the IndexNow key file and llms.txt, the
// last with every lake guide appended so AI crawlers find them.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LAKE_SLUGS, LANG_NAMES, guidePathIn, lakesPathIn } from '../../src/i18n/i18n.ts';

const ROOT = new URL('../..', import.meta.url).pathname;
const SITE = join(ROOT, 'dist-site');
const PUBLIC = join(ROOT, 'landing/public');
const SITE_URL = (process.env.SITE_URL ?? 'https://lacusapp.ch').replace(/\/$/, '');

for (const file of ['index.html', 'app.html', 'sitemap.xml']) {
  if (!existsSync(join(SITE, file))) throw new Error(`assemble: dist-site/${file} missing; run npm run build:site`);
}
if (!readFileSync(join(SITE, 'index.html'), 'utf8').includes('rel="canonical"')) {
  throw new Error('assemble: dist-site/index.html is not the pre-rendered Home; run npm run build:site');
}

copyFileSync(join(PUBLIC, 'og-image.jpg'), join(SITE, 'og-image.jpg'));
// The IndexNow key file (32 hex characters .txt): proves to Bing and the other IndexNow engines that
// our pings come from the site (deploy/site/search-engines.mjs).
for (const name of readdirSync(PUBLIC).filter((file) => /^[0-9a-f]{32}\.txt$/.test(file))) copyFileSync(join(PUBLIC, name), join(SITE, name));
// GitHub Pages' redirect page has no use here (Firebase serves app.html instead).
rmSync(join(SITE, '404.html'), { force: true });

// llms.txt: the site's description, then every guide with its address.
const guides = readdirSync(join(ROOT, 'src/content/lakes')).flatMap((file) => {
  const match = file.match(/^([\w-]+)\.(\w+)\.md$/);
  if (!match || !LAKE_SLUGS[match[1]] || !(match[2] in LANG_NAMES)) return [];
  const raw = readFileSync(join(ROOT, 'src/content/lakes', file), 'utf8');
  if (match[2] !== 'en' && !/^---\n[\s\S]*?^description:/m.test(raw)) return [];
  const title = raw.match(/^# (.+)$/m)?.[1] ?? match[1];
  const description = raw.match(/^description:\s*(.+)$/m)?.[1];
  return [{ lang: match[2], title, description, url: SITE_URL + guidePathIn(match[1], match[2]) }];
});
const langs = Object.keys(LANG_NAMES).filter((lang) => guides.some((guide) => guide.lang === lang));
const sections = langs.map((lang) =>
  [
    `## Lake guides${lang === 'en' ? '' : ` (${LANG_NAMES[lang]})`}`,
    '',
    `- [${lang === 'en' ? 'All lakes' : LANG_NAMES[lang]}](${SITE_URL}${lakesPathIn(lang)})`,
    ...guides
      .filter((guide) => guide.lang === lang)
      .sort((a, b) => a.title.localeCompare(b.title))
      .map((guide) => `- [${guide.title}](${guide.url})${guide.description ? `: ${guide.description}` : ''}`),
  ].join('\n'),
);
const llms = readFileSync(join(PUBLIC, 'llms.txt'), 'utf8').trimEnd();
writeFileSync(join(SITE, 'llms.txt'), `${llms}\n\n${sections.join('\n\n')}\n`);

// build.json: the commit this site was built from, and whether tracked files had changes not yet
// committed. The daily refresh of the timetable pages (deploy/site/refresh.py) re-renders from exactly
// this commit, so it never publishes code that is not live; it skips a site built from changes.
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
writeFileSync(join(SITE, 'build.json'), `${JSON.stringify({ commit: git('rev-parse', 'HEAD'), dirty: git('status', '--porcelain', '--untracked-files=no') !== '' })}\n`);

console.log(`assemble: Home at /, app.html for the rest, llms.txt with ${guides.length} guides`);
