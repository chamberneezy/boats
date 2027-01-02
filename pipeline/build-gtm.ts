// `npm run build:gtm`: writes the GTM container (analytics/gtm/container.json) from
// src/analytics/events.ts and the shared analytics vectors the iOS and Android apps test against
// (pipeline/tests/fixtures/analytics-vectors.json). Run it after a change to events.ts on purpose;
// `npm run test:analytics` fails while either file is out of step.
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildContainer } from './gtmContainer.ts';
import { buildVectors } from './analyticsVectors.ts';

const write = (path: string, data: unknown) => {
  const url = new URL(`../${path}`, import.meta.url);
  mkdirSync(new URL('.', url), { recursive: true });
  writeFileSync(url, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`wrote ${path}`);
};
write('analytics/gtm/container.json', buildContainer());
write('pipeline/tests/fixtures/analytics-vectors.json', buildVectors());
