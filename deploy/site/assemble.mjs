// lacusapp.ch before launch (owner, 2026-12-13): the coming-soon page stays at the domain's root and
// the rest of the site goes live under it, so its guides are indexed on the real domain. Run by
// `npm run build:site` after the app (dist-site/, base /, pre-rendered) and the coming-soon page
// (dist-landing/) are built:
//   - dist-site/index.html, the app's own start page, becomes app.html: Firebase Hosting serves it
//     for every address that has no file of its own (trips, results; deploy/site/deploy.py);
//   - the coming-soon page's index.html, assets, llms.txt and og-image take the root;
//   - the sitemap and robots.txt are the pre-render's (they already list the root);
//   - llms.txt gets the lake guides, so AI crawlers find them.
import { copyFileSync, cpSync, existsSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { LAKE_SLUGS, LANG_NAMES, guidePathIn, lakesPathIn } from '../../src/i18n/i18n.ts';

const ROOT = new URL('../..', import.meta.url).pathname;
const SITE = join(ROOT, 'dist-site');
const LANDING = join(ROOT, 'dist-landing');
const SITE_URL = (process.env.SITE_URL ?? 'https://lacusapp.ch').replace(/\/$/, '');

for (const dir of [SITE, LANDING]) {
  if (!existsSync(join(dir, 'index.html'))) throw new Error(`assemble: ${dir}/index.html missing; run npm run build:site`);
}
if (existsSync(join(SITE, 'app.html'))) throw new Error('assemble: dist-site was already assembled; rebuild it');

renameSync(join(SITE, 'index.html'), join(SITE, 'app.html'));
// app.html stands in for trips and anything else without a page of its own: not for search results.
const app = readFileSync(join(SITE, 'app.html'), 'utf8');
writeFileSync(join(SITE, 'app.html'), app.replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n    <meta name="robots" content="noindex" />'));
copyFileSync(join(LANDING, 'index.html'), join(SITE, 'index.html'));
cpSync(join(LANDING, 'assets'), join(SITE, 'assets'), { recursive: true });
for (const name of ['og-image.jpg']) copyFileSync(join(LANDING, name), join(SITE, name));
// The IndexNow key file (32 hex characters .txt, landing/public): proves to Bing and the other
// IndexNow engines that our pings come from the site (deploy/site/search-engines.mjs).
for (const name of readdirSync(LANDING).filter((file) => /^[0-9a-f]{32}\.txt$/.test(file))) copyFileSync(join(LANDING, name), join(SITE, name));
// GitHub Pages' redirect page has no use here (Firebase serves app.html instead).
rmSync(join(SITE, '404.html'), { force: true });

// llms.txt: the coming-soon page's text, then every guide with its address.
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
const llms = readFileSync(join(LANDING, 'llms.txt'), 'utf8').trimEnd();
writeFileSync(join(SITE, 'llms.txt'), `${llms}\n\n${sections.join('\n\n')}\n`);

console.log(`assemble: coming-soon at /, app.html for the rest, llms.txt with ${guides.length} guides`);
