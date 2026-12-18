// The one rule the apps use to lay a published correction (src/data/appTexts.json, contract
// AppTextsPackage in src/timetable/types.ts) over a bundled on-screen text. iOS and Android port it
// line for line and check it against pipeline/tests/fixtures/app-text-vectors.json. The web does not
// use it (its texts are in src/i18n/ui.ts and deploy with the site).

import type { AppTextCorrection, AppTextLang } from './timetable/types.ts';

// printf-style placeholders as both platforms write them: %@ %d %lld %s %1$s %2$@ %.1f …; %% is a
// literal percent sign, not a placeholder. No space flag: in "50 % de réduction" the "% d" is
// French spacing, not a number (found by the Android port, 2026-12-18).
const PLACEHOLDER = /%(?:(\d+)\$)?[-+#0]*\d*(?:\.\d+)?(?:hh|h|ll|l|q|z|t|j|L)?([@dDiuUxXoOfFeEgGcCsSaAp])|%%/g;

/** The placeholders of a text, position and width dropped, sorted: "%1$s und %2$d" -> ["d", "s"]. */
export function placeholders(text: string): string[] {
  const found: string[] = [];
  for (const match of text.matchAll(PLACEHOLDER)) {
    if (match[0] === '%%') continue;
    const kind = match[2];
    // Integers are one kind whichever way they are written (%d, %lld, %i …).
    found.push(/[dDiuU]/.test(kind) ? 'd' : /[sS@]/.test(kind) ? 's' : kind);
  }
  return found.sort();
}

/**
 * The text an app shows for one key in one language: the correction's text when `correction` is for
 * this very English (`english` equals the app's bundled English exactly), has a text in `lang`, and
 * that text has the same placeholders as the bundled text in `lang`; otherwise the bundled text.
 * `bundledEnglish` is the app's own English for the key, `bundled` its text in `lang`.
 */
export function appText(bundledEnglish: string, bundled: string, lang: AppTextLang, correction: AppTextCorrection | undefined): string {
  if (!correction || correction.english !== bundledEnglish) return bundled;
  const text = correction.texts[lang];
  if (!text || !text.trim()) return bundled;
  const want = placeholders(bundled), got = placeholders(text);
  if (want.length !== got.length || want.some((kind, i) => kind !== got[i])) return bundled;
  return text;
}
