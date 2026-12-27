import { useLocation } from 'react-router';
import { LOCALES, uiLangOf, type Lang, type UiLang } from '../../i18n/i18n';
import { pageLang } from '../../siteHome';
import { TWELVE_TEXT, type TwelveText } from './text';

/** Home's words in the page's language (from its address), with the locale for dates and numbers. */
export function useTwelve(): { lang: Lang; ui: UiLang; x: TwelveText; locale: string } {
  const lang = pageLang(useLocation().pathname);
  const ui = uiLangOf(lang);
  return { lang, ui, x: TWELVE_TEXT[lang], locale: LOCALES[ui] };
}
