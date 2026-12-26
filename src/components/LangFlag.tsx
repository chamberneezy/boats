// A small flag before a language's name in the language lists (owner, 2026-12-26: flags on the
// languages, web and apps alike). Pictures, not emoji: Windows draws no flag emoji. Files in
// public/flags/ are Wikimedia Commons' public-domain flags, served from our own site.
// Decorative: the language's name beside it is what screen readers read.
import type { Lang } from '../i18n/i18n';

const FLAG_OF: Record<Lang, string> = { en: 'gb', de: 'de', fr: 'fr', it: 'it', gsw: 'ch', ar: 'sa', ja: 'jp', zh: 'cn', hi: 'in' };

export function LangFlag({ lang }: { lang: Lang }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}flags/${FLAG_OF[lang]}.svg`}
      alt=""
      aria-hidden="true"
      width={18}
      height={12}
      loading="lazy"
      decoding="async"
      className="me-1.5 inline-block h-3 w-[18px] shrink-0 rounded-[2px] object-cover align-[-1px] ring-1 ring-deep-lake/10"
    />
  );
}
