// Publishes src/data/appTexts.json (corrections to the apps' own on-screen texts) as a hash-named file plus a small manifest at the bucket root, like the notices,
// so iOS and Android pick up a changed text without an app release. Refuses to publish a file that
// fails validation (pipeline/appTexts.ts).
//
//   npm run build:app-texts [-- --out dir]   -> <out>/app-texts/{app-texts-manifest.json, app-texts.<hash>.json}

import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { APP_TEXTS_SCHEMA_VERSION } from '../src/timetable/types.ts';
import { readAppTexts, validateAppTexts } from './appTexts.ts';
import { publishPackage } from './publishPackage.ts';

const { values } = parseArgs({ options: { out: { type: 'string', default: join(import.meta.dirname, 'out') } } });

const pkg = readAppTexts();
const problems = validateAppTexts(pkg);
if (problems.length) {
  console.error(`src/data/appTexts.json is not publishable:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
const result = publishPackage(values.out!, 'app-texts', 'appTexts', APP_TEXTS_SCHEMA_VERSION, pkg);
console.log(result.changed ? `Published ${result.fileName}: ${Object.keys(pkg.ios).length + " iOS and " + Object.keys(pkg.android).length + " Android corrections"} (${(result.bytes / 1024).toFixed(1)} KB)` : `Unchanged (${result.fileName}); nothing published.`);
