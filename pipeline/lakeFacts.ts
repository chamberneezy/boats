// Checks src/data/lakeFacts.json (the figures and facts the apps show about a lake on Home) before it
// is published: the file is edited by hand, and a mistake in it would reach every rider's app at once.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LakeFactsPackage } from '../src/timetable/types.ts';
import { DATA_LANGS, LAKE_FACTS_SCHEMA_VERSION } from '../src/timetable/types.ts';
import { LAKES } from './lakes.ts';

export const LAKE_FACTS_PATH = join(import.meta.dirname, '..', 'src', 'data', 'lakeFacts.json');
const LANGS = ['en', ...DATA_LANGS] as const;
const FIGURES = ['areaKm2', 'maxDepthM', 'elevationM', 'lengthKm'] as const;

export function readLakeFacts(): LakeFactsPackage {
  return JSON.parse(readFileSync(LAKE_FACTS_PATH, 'utf8'));
}

export function validateLakeFacts(pkg: LakeFactsPackage): string[] {
  const problems: string[] = [];
  if (pkg.schemaVersion !== LAKE_FACTS_SCHEMA_VERSION) problems.push(`schemaVersion ${pkg.schemaVersion}, expected ${LAKE_FACTS_SCHEMA_VERSION}`);
  if (!pkg.lakes || typeof pkg.lakes !== 'object') return [...problems, 'lakes must be an object keyed by lake id'];
  for (const id of Object.keys(LAKES)) if (!pkg.lakes[id]) problems.push(`${id}: no entry`);
  for (const [id, lake] of Object.entries(pkg.lakes)) {
    if (!LAKES[id]) problems.push(`${id}: not a lake of pipeline/lakes.ts`);
    if (!/^https:\/\//.test(lake.source ?? '')) problems.push(`${id}: source must be an https link`);
    for (const figure of FIGURES) {
      const value = lake[figure];
      if (value !== undefined && value !== null && !(typeof value === 'number' && value > 0)) problems.push(`${id}: ${figure} must be a positive number, or null when unknown`);
    }
    if (!Array.isArray(lake.facts) || lake.facts.length === 0) {
      problems.push(`${id}: no facts`);
      continue;
    }
    lake.facts.forEach((fact, i) => {
      const where = `${id} fact ${i + 1}`;
      const keys = Object.keys(fact).sort().join(',');
      if (keys !== [...LANGS].sort().join(',')) problems.push(`${where}: must have exactly ${LANGS.join(', ')} (has ${keys})`);
      for (const lang of LANGS) if (!fact[lang]?.trim()) problems.push(`${where}: empty ${lang}`);
      if (fact.de?.includes('ß')) problems.push(`${where}: Swiss Standard German has no ß`);
      if (/ [:;?!]/.test(fact.fr ?? '')) problems.push(`${where}: French needs a no-break space before : ; ? !`);
    });
  }
  return problems;
}
