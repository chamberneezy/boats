import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { dirOf, htmlLangOf, type Lang } from './i18n/i18n';
import { pageLang } from './siteHome';

// The scripts Kanit and Karma lack (owner, 2026-12-24): Noto Sans for Arabic, Japanese, Simplified
// Chinese, and Devanagari headings (Karma has Devanagari for body text). Loaded from Google Fonts,
// which the privacy notice already names, only on a page in that language; src/index.css puts
// them after Kanit and Karma, so Latin text (pier and boat names) keeps the Lacus fonts.
const SCRIPT_FONTS: Partial<Record<Lang, string>> = {
  ar: 'family=Noto+Sans+Arabic:wght@400;500;600',
  ja: 'family=Noto+Sans+JP:wght@400;500;600',
  zh: 'family=Noto+Sans+SC:wght@400;500;600',
  hi: 'family=Noto+Sans+Devanagari:wght@500;600',
};

/** The document's language, writing direction and script font, from the address of the page on
 *  show (Layout calls it once for every page). The pre-render saves them with each page. */
export function useDocumentLang() {
  const lang = pageLang(useLocation().pathname);
  useEffect(() => {
    const html = document.documentElement;
    html.lang = htmlLangOf(lang);
    html.dir = dirOf(lang);
    const family = SCRIPT_FONTS[lang];
    if (family && !document.getElementById(`font-${lang}`)) {
      const link = document.createElement('link');
      link.id = `font-${lang}`;
      link.rel = 'stylesheet';
      link.href = `https://fonts.googleapis.com/css2?${family}&display=swap`;
      document.head.appendChild(link);
    }
  }, [lang]);
}
