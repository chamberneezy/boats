// Checks src/data/appTexts.json (published corrections to the apps' own on-screen texts, see
// AppTextsPackage in src/timetable/types.ts) before it is published. The apps check each correction
// again against their bundled texts (src/appTexts.ts), so a stale or broken one is never shown; this
// catches the mistakes early.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { placeholders } from '../src/appTexts.ts';
import type { AppTextLang, AppTextsPackage } from '../src/timetable/types.ts';
import { APP_TEXT_LANGS, APP_TEXTS_SCHEMA_VERSION } from '../src/timetable/types.ts';

export const APP_TEXTS_PATH = join(import.meta.dirname, '..', 'src', 'data', 'appTexts.json');
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function readAppTexts(): AppTextsPackage {
  return JSON.parse(readFileSync(APP_TEXTS_PATH, 'utf8'));
}

export function validateAppTexts(pkg: AppTextsPackage): string[] {
  const problems: string[] = [];
  if (pkg.schemaVersion !== APP_TEXTS_SCHEMA_VERSION) problems.push(`schemaVersion ${pkg.schemaVersion}, expected ${APP_TEXTS_SCHEMA_VERSION}`);
  for (const platform of ['ios', 'android'] as const) {
    const corrections = pkg[platform];
    if (!corrections || typeof corrections !== 'object' || Array.isArray(corrections)) {
      problems.push(`${platform} must be an object keyed by the app's string key`);
      continue;
    }
    for (const [key, correction] of Object.entries(corrections)) {
      const where = `${platform} "${key}"`;
      if (!key.trim()) problems.push(`${platform}: empty key`);
      if (platform === 'android' && !/^[a-z][a-z0-9_]*$/.test(key)) problems.push(`${where}: an Android string name is lower-case letters, digits and _`);
      if (!correction.english?.trim()) problems.push(`${where}: english (the app's bundled English) is required`);
      if (!correction.note?.trim()) problems.push(`${where}: note (why) is required`);
      if (!ISO_DATE.test(correction.updated ?? '')) problems.push(`${where}: updated must be YYYY-MM-DD`);
      const texts = Object.entries(correction.texts ?? {});
      if (texts.length === 0) problems.push(`${where}: texts has no language`);
      const want = placeholders(correction.english ?? '').join(' ');
      for (const [lang, text] of texts) {
        if (!APP_TEXT_LANGS.includes(lang as AppTextLang)) problems.push(`${where}: texts.${lang} is not one of ${APP_TEXT_LANGS.join(', ')}`);
        if (!text?.trim()) problems.push(`${where}: texts.${lang} is empty`);
        else if (placeholders(text).join(' ') !== want) problems.push(`${where}: texts.${lang} has placeholders [${placeholders(text)}], the English [${placeholders(correction.english ?? '')}]`);
        if (lang === 'de' && text.includes('ß')) problems.push(`${where}: Swiss Standard German has no ß`);
        if (lang === 'fr' && / [:;?!»]|« /.test(text)) problems.push(`${where}: French needs no-break spaces (before : ; ? ! », after «)`);
      }
    }
  }
  return problems;
}
