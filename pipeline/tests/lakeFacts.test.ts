// The lake facts the apps show on Home (src/data/lakeFacts.json, bundled by iOS and Android) are in
// English, German, French and Italian (owner, 2026-12-13: the apps are translated). A fact missing a
// language would show English in a German app, so it fails here; so do the wording rules shared with
// the guides (Swiss Standard German: no sharp s; French: a no-break space before : and ;).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DATA_LANGS } from '../../src/timetable/types.ts';

const FILE = new URL('../../src/data/lakeFacts.json', import.meta.url).pathname;
const LANGS = ['en', ...DATA_LANGS] as const;

type Fact = Record<string, string>;
const file = JSON.parse(readFileSync(FILE, 'utf8')) as { lakes: Record<string, { facts: Fact[]; source: string }> };
const directory = JSON.parse(readFileSync(new URL('../../src/data/directory.json', import.meta.url).pathname, 'utf8')) as {
  lakes: { id: string }[];
};

test('every directory lake has facts with a source', () => {
  for (const { id } of directory.lakes) {
    const lake = file.lakes[id];
    assert.ok(lake, `${id}: no entry`);
    assert.ok(lake.facts.length > 0, `${id}: no facts`);
    assert.match(lake.source, /^https:\/\//, `${id}: no source`);
  }
});

test('every fact is in English, German, French and Italian, and in nothing else', () => {
  for (const [id, lake] of Object.entries(file.lakes)) {
    lake.facts.forEach((fact, i) => {
      assert.deepEqual(Object.keys(fact).sort(), [...LANGS].sort(), `${id} fact ${i + 1}: languages`);
      for (const lang of LANGS) assert.ok(fact[lang].trim().length > 0, `${id} fact ${i + 1}: empty ${lang}`);
    });
  }
});

test('wording rules: no sharp s in German, a no-break space before : and ; in French', () => {
  for (const [id, lake] of Object.entries(file.lakes)) {
    lake.facts.forEach((fact, i) => {
      assert.ok(!fact.de.includes('ß'), `${id} fact ${i + 1}: German has ß`);
      assert.doesNotMatch(fact.fr, /[^ ][:;]/, `${id} fact ${i + 1}: French needs a no-break space before : or ;`);
    });
  }
});
