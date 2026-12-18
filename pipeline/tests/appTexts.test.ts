// Translations are data, never an app release (owner, 2026-12-18): the apps' lake facts and the
// corrections to their own texts are published (pipeline/lakeFacts.ts, pipeline/appTexts.ts). This
// checks both files, the shared rule against the vectors the apps port, and, where the app projects
// are on this machine (not in CI), that every correction is for a text the app really has.

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { appText, placeholders } from '../../src/appTexts.ts';
import type { AppTextCorrection, AppTextLang } from '../../src/timetable/types.ts';
import { readAppTexts, validateAppTexts } from '../appTexts.ts';
import { readLakeFacts, validateLakeFacts } from '../lakeFacts.ts';

test('the lake facts are publishable', () => {
  assert.deepEqual(validateLakeFacts(readLakeFacts()), []);
});

test('the app text corrections are publishable', () => {
  assert.deepEqual(validateAppTexts(readAppTexts()), []);
});

test('placeholders are read as both platforms write them', () => {
  assert.deepEqual(placeholders('%1$s um %2$s'), ['s', 's']);
  assert.deepEqual(placeholders('%@, %lld and %d, 50%%'), ['d', 'd', 's']);
  assert.deepEqual(placeholders('%.1f km'), ['f']);
  assert.deepEqual(placeholders('50 % de réduction, 50% off'), []);
});

test('the shared rule gives every vector its expected text', () => {
  const { cases } = JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures/app-text-vectors.json'), 'utf8')) as {
    cases: { name: string; bundledEnglish: string; bundled: string; lang: AppTextLang; correction: AppTextCorrection | null; expected: string }[];
  };
  assert.ok(cases.length >= 10);
  for (const c of cases) assert.equal(appText(c.bundledEnglish, c.bundled, c.lang, c.correction ?? undefined), c.expected, c.name);
});

// The apps' bundled English, read from their projects when they are here.
const IOS_STRINGS = join(homedir(), 'Projects/mobile/ios/Lacus/Lacus/Resources/Localizable.xcstrings');
const ANDROID_STRINGS = join(homedir(), 'Projects/mobile/android/Lacus/app/src/main/res/values/strings.xml');

function iosEnglish(): Map<string, string> {
  const catalog = JSON.parse(readFileSync(IOS_STRINGS, 'utf8')) as { strings: Record<string, { localizations?: { en?: { stringUnit?: { value: string } } } }> };
  return new Map(Object.entries(catalog.strings).map(([key, entry]) => [key, entry.localizations?.en?.stringUnit?.value ?? key]));
}

function androidEnglish(): Map<string, string> {
  const xml = readFileSync(ANDROID_STRINGS, 'utf8');
  const unescape = (text: string) =>
    text
      .replace(/^"(.*)"$/s, '$1')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
      .replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\(['"@?\\])/g, '$1');
  return new Map([...xml.matchAll(/<string name="([^"]+)"[^>]*>([\s\S]*?)<\/string>/g)].map((m) => [m[1], unescape(m[2])]));
}

test('every correction is for a text the app has, with that exact English (app projects on this machine only)', (t) => {
  const pkg = readAppTexts();
  for (const [platform, path, read] of [['ios', IOS_STRINGS, iosEnglish], ['android', ANDROID_STRINGS, androidEnglish]] as const) {
    const corrections = Object.entries(pkg[platform]);
    if (corrections.length === 0) continue;
    if (!existsSync(path)) {
      t.diagnostic(`${platform}: ${path} not here; skipped`);
      continue;
    }
    const english = read();
    for (const [key, correction] of corrections) {
      assert.ok(english.has(key), `${platform} "${key}": no such string in the app`);
      assert.equal(correction.english, english.get(key), `${platform} "${key}": english differs from the app's`);
    }
  }
});
