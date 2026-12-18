import { useLocation } from 'react-router';
import { pageLang } from '../siteHome';
import { LOCALES, uiLangOf, type UiLang } from './i18n';
import { UI, type UiStrings } from './ui';

/** The site's words in the language of the page on show (its address says which; Swiss German
 *  pages use Standard German), and that language's way of writing dates. */
export function useUi(): { lang: UiLang; t: UiStrings; locale: string } {
  const lang = uiLangOf(pageLang(useLocation().pathname));
  return { lang, t: UI[lang], locale: LOCALES[lang] };
}
