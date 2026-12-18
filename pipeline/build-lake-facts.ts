// Publishes src/data/lakeFacts.json (the figures and facts the apps show about a lake on Home) as a hash-named file plus a small manifest at the bucket root, like the notices,
// so iOS and Android pick up a changed text without an app release. Refuses to publish a file that
// fails validation (pipeline/lakeFacts.ts).
//
//   npm run build:lake-facts [-- --out dir]   -> <out>/lake-facts/{lake-facts-manifest.json, lake-facts.<hash>.json}

import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { LAKE_FACTS_SCHEMA_VERSION } from '../src/timetable/types.ts';
import { readLakeFacts, validateLakeFacts } from './lakeFacts.ts';
import { publishPackage } from './publishPackage.ts';

const { values } = parseArgs({ options: { out: { type: 'string', default: join(import.meta.dirname, 'out') } } });

const pkg = readLakeFacts();
const problems = validateLakeFacts(pkg);
if (problems.length) {
  console.error(`src/data/lakeFacts.json is not publishable:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
const result = publishPackage(values.out!, 'lake-facts', 'lakeFacts', LAKE_FACTS_SCHEMA_VERSION, pkg);
console.log(result.changed ? `Published ${result.fileName}: ${Object.keys(pkg.lakes).length + " lakes"} (${(result.bytes / 1024).toFixed(1)} KB)` : `Unchanged (${result.fileName}); nothing published.`);
