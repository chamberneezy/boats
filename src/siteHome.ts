import { isLang, lakesPathIn, type Lang } from './i18n/i18n';

// lacusapp.ch before launch (`npm run build:site`): "/" is the full-screen coming-soon page, with no
// header, menu or way back. The site's own links then never lead there: the logo opens the lakes
// overview and there is no "Home" link, until Home goes live on the domain.
export const HOME_IS_COMING_SOON = import.meta.env.VITE_COMING_SOON_HOME === '1';

/** The language of the page at this address: the guides and overviews carry it as their first word. */
export function pageLang(pathname: string): Lang {
  const first = pathname.split('/')[1];
  return isLang(first) ? first : 'en';
}

/** Where the logo leads: Home, or before launch the lakes overview in the page's language. */
export const homePathFor = (lang: Lang) => (HOME_IS_COMING_SOON ? lakesPathIn(lang) : '/');
