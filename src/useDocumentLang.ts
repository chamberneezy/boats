import { useEffect } from 'react';
import type { Lang } from './i18n/i18n';

/** The document's language (<html lang>) while a page in another language is shown. */
export function useDocumentLang(lang: Lang) {
  useEffect(() => {
    const previous = document.documentElement.lang;
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = previous;
    };
  }, [lang]);
}
