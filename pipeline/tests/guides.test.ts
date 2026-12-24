// Every translated lake guide (src/content/lakes/<lake>.<lang>.md) must keep the English guide's
// shape and the markers the website reads (owner, 2026-12-13: guides in several languages). A
// translation that drops a question, a table row or a photo, renames a pier in the trips table or
// misses the words the page recognises would go online broken, so it fails here instead.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { LAKE_SLUGS, LANGS, stringsFor, type Lang } from '../../src/i18n/i18n.ts';

const DIR = new URL('../../src/content/lakes/', import.meta.url).pathname;

const files = readdirSync(DIR).flatMap((file) => {
  const match = file.match(/^([\w-]+)\.(\w+)\.md$/);
  return match ? [{ file, lakeId: match[1], lang: match[2] }] : [];
});
const translations = files.filter((entry) => entry.lang !== 'en');
const read = (file: string) => readFileSync(join(DIR, file), 'utf8');

/** The guide without its header block. */
const body = (raw: string) => raw.replace(/^---\n[\s\S]*?\n---\n/, '');

function shape(raw: string) {
  const text = body(raw);
  const lines = text.split('\n');
  const faqStart = lines.findIndex((line) => LANGS.some((lang) => line === `## ${stringsFor(lang).faqHeading}`));
  return {
    h1: lines.filter((line) => line.startsWith('# ')).length,
    h2: lines.filter((line) => line.startsWith('## ')).length,
    searches: lines.filter((line) => line.trim() === '[[search]]').length,
    photos: lines.map((line) => line.match(/\(photo:([\w-]+)\)/)?.[1]).filter(Boolean),
    tableRows: lines.filter((line) => line.startsWith('|') && !/^\|[-| ]+\|$/.test(line)).length,
    questions: faqStart < 0 ? -1 : lines.slice(faqStart).filter((line) => /^\*\*.+\*\*$/.test(line.trim())).length,
    rules: lines.filter((line) => /^-{3,}$/.test(line.trim())).length,
  };
}

/** The popular-trips table: header cells and the first two cells (piers) of each row. */
function tripTable(raw: string, lang: Lang) {
  const t = stringsFor(lang);
  const lines = body(raw).split('\n');
  const start = lines.findIndex((line) => line.startsWith(`| ${t.tableFrom} | ${t.tableTo} |`));
  if (start < 0) return null;
  const rows: string[][] = [];
  for (const line of lines.slice(start + 2)) {
    if (!line.startsWith('|')) break;
    rows.push(line.split('|').slice(1, -1).map((cell) => cell.trim()));
  }
  return { head: lines[start].split('|').slice(1, -1).map((cell) => cell.trim()), rows };
}

const withoutNote = (pier: string) => pier.replace(/\s*\(.*\)\s*$/, '');

test('every guide file is a known lake and language', () => {
  for (const { file, lakeId, lang } of files) {
    assert.ok(LAKE_SLUGS[lakeId], `${file}: unknown lake`);
    assert.ok((LANGS as readonly string[]).includes(lang), `${file}: unknown language`);
  }
});

test('every translation has its English original and a description header', () => {
  for (const { file, lakeId } of translations) {
    assert.ok(files.some((entry) => entry.lakeId === lakeId && entry.lang === 'en'), `${file}: no English guide for ${lakeId}`);
    const description = read(file).match(/^---\ndescription:\s*(.+)\n---\n/)?.[1];
    assert.ok(description, `${file}: missing the "---/description: .../---" header`);
    assert.ok(description.length <= 200, `${file}: description is ${description.length} characters (keep it under ~160)`);
  }
});

test('every translation keeps the English guide’s shape', () => {
  for (const { file, lakeId } of translations) {
    const english = shape(read(`${lakeId}.en.md`));
    const translated = shape(read(file));
    assert.deepEqual(translated, english, `${file}: sections, questions, table rows, photos, [[search]] or rules differ from ${lakeId}.en.md`);
  }
});

test('every translation’s trips table is one the page recognises, with the same piers', () => {
  for (const { file, lakeId, lang } of translations as { file: string; lakeId: string; lang: Lang }[]) {
    const english = tripTable(read(`${lakeId}.en.md`), 'en');
    if (!english) continue;
    const t = stringsFor(lang);
    const table = tripTable(read(file), lang);
    assert.ok(table, `${file}: no trips table starting "| ${t.tableFrom} | ${t.tableTo} |"`);
    assert.equal(table.head.length, english.head.length, `${file}: trips table has ${table.head.length} columns, English ${english.head.length}`);
    for (const label of table.head.slice(4)) {
      assert.ok(label.startsWith(t.perDayPrefix), `${file}: column "${label}" must start with "${t.perDayPrefix}"`);
    }
    assert.equal(table.rows.length, english.rows.length, `${file}: trips table rows`);
    table.rows.forEach((row, i) => {
      const [from, to] = english.rows[i];
      assert.equal(withoutNote(row[0]), withoutNote(from), `${file}: row ${i + 1} first pier`);
      assert.equal(withoutNote(row[1]), withoutNote(to), `${file}: row ${i + 1} second pier`);
      for (const cell of [row[2], row[3]]) {
        assert.ok(cell.startsWith(t.about) || !english.rows[i][2].startsWith('about '), `${file}: row ${i + 1} time "${cell}" must start with "${t.about}"`);
      }
    });
  }
});

test('translations follow the wording rules', () => {
  const banned: Partial<Record<Lang, RegExp>> = {
    de: /ß|Überfahrt/,
    fr: /traversée/i,
    it: /traversata/i,
    gsw: /ß|Überfahrt/,
  };
  for (const { file, lang } of translations as { file: string; lang: Lang }[]) {
    const rule = banned[lang];
    const hit = rule && body(read(file)).match(rule);
    assert.ok(!hit, `${file}: "${hit?.[0]}" (Swiss German writes ss; a trip is never a crossing)`);
  }
});

test('the directory’s lake names in each language are the website’s', async () => {
  const { LAKE_NAMES } = await import('../../src/i18n/i18n.ts');
  const directory = JSON.parse(readFileSync(new URL('../../src/data/directory.json', import.meta.url), 'utf8'));
  for (const lake of directory.lakes) {
    for (const lang of ['de', 'fr', 'it', 'ar', 'ja', 'zh', 'hi'] as const) {
      assert.equal(lake.names?.[lang], LAKE_NAMES[lake.id]?.[lang], `${lake.id}: directory.json names.${lang} vs src/i18n/i18n.ts`);
    }
  }
});
