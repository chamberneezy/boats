// The analytics banner (GA4 measurement plan, "Consent Mode v2 configuration"): one first-party card
// for every visitor without a stored choice, and again from "Privacy settings". Swiss visitors are
// told and can decline (opt-out); everyone else is asked first (opt-in). Accept and Decline carry
// equal weight, and neither is gold: gold is the one call to action of a page. Rendered in the
// browser only, never into the pre-rendered pages, and never at all while analytics is off.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { pagePathIn } from '../i18n/i18n';
import { useUi } from '../i18n/useUi';
import { CONSENT_TEXT } from './consentText';
import { acceptAnalytics, ANALYTICS_ON, bannerRendered, consentRegime, declineAnalytics, isBannerOpen, openPrivacySettings, subscribeBanner } from './track';

const BUTTON =
  'flex-1 cursor-pointer rounded-[12px] border border-deep-lake/25 bg-surface-card px-4 py-2.5 font-display text-[15px] font-medium leading-5 text-deep-lake transition-colors hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpine-sky';

export function ConsentBanner() {
  const open = useSyncExternalStore(subscribeBanner, isBannerOpen, () => false);
  // Client only: the first render (and the pre-render) shows nothing.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const shown = ANALYTICS_ON && mounted && open;
  useEffect(() => {
    if (shown) bannerRendered();
  }, [shown]);
  const { lang } = useUi();
  if (!shown) return null;
  const t = CONSENT_TEXT[lang];
  return (
    <section
      role="region"
      aria-label={t.title}
      className="fixed inset-x-3 bottom-3 z-40 rounded-[14px] bg-surface-card p-5 text-deep-lake shadow-card md:inset-x-auto md:end-6 md:bottom-6 md:w-[420px] md:rounded-[16px]"
    >
      <h2 className="m-0 font-display text-base font-medium leading-6">{t.title}</h2>
      <p className="mb-4 mt-1 font-body text-[15px] leading-[22px] text-deep-lake/85">
        {consentRegime() === 'web_opt_out' ? t.optOut : t.optIn}{' '}
        <Link to={pagePathIn('privacy', lang)} className="text-alpine-sky underline-offset-2 hover:underline">
          {t.notice}
        </Link>
      </p>
      <div className="flex gap-2">
        <button type="button" onClick={acceptAnalytics} className={BUTTON}>
          {t.accept}
        </button>
        <button type="button" onClick={declineAnalytics} className={BUTTON}>
          {t.decline}
        </button>
      </div>
    </section>
  );
}

/** "Privacy settings": reopens the banner. Nothing while analytics is off. */
export function PrivacySettingsLink({ className = '', onOpen }: { className?: string; onOpen?: () => void }) {
  const { lang } = useUi();
  if (!ANALYTICS_ON) return null;
  const open = () => {
    onOpen?.();
    openPrivacySettings();
  };
  return (
    <button type="button" onClick={open} className={`cursor-pointer border-0 bg-transparent p-0 font-[inherit] text-[length:inherit] text-inherit hover:underline ${className}`}>
      {CONSENT_TEXT[lang].settings}
    </button>
  );
}
