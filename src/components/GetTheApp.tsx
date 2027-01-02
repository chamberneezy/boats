// The "Get the app" card for phone visitors (owner, 2026-12-29): on an iPhone or iPad the App Store
// card, on Android the Google Play card, never on a computer. It looks like the water taxi card (a
// quiet white card, icon and title, one grey link), so the page's one gold button stays the trip's.
// Shown only once that platform's store link is filled in (STORE_URLS in home/data.ts): until the
// apps are in the stores it renders nothing, so it can be deployed now and switched on by filling
// in the link. Placed after the search results, on the trip page and on Home under the hero.
// In development `?appcard=ios` or `?appcard=android` shows it on any device, with a dummy link.
import { ExternalLink } from 'lucide-react';
import { useEffect, useState } from 'react';
import { STORE_URLS } from '../home/data';
import { useUi } from '../i18n/useUi';
import type { UiLocation } from '../analytics/events';
import { currentPageType, linkAttrs, track, viewAttrs } from '../analytics/track';

type Platform = 'ios' | 'android';

const LOGO_SRC = `${import.meta.env.BASE_URL}logo-mark.svg`;
const LINK = 'inline-flex items-center gap-1.5 rounded-[10px] bg-surface-sunken px-3 py-2 font-display text-[14px] font-medium leading-5 text-deep-lake no-underline hover:bg-hairline';

function phonePlatform(): Platform | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'android';
  // iPadOS reports itself as a Mac; a Mac has no touch screen.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return null;
}

function devPreview(): Platform | null {
  if (!import.meta.env.DEV || typeof location === 'undefined') return null;
  const value = new URLSearchParams(location.search).get('appcard');
  return value === 'ios' || value === 'android' ? value : null;
}

/** The store to offer on this device, or null (a computer, or that app isn't in its store yet). */
function useStore(): { platform: Platform; url: string } | null {
  // Decided after the first render, so the pre-rendered page (taken on a computer) never has it.
  const [store, setStore] = useState<{ platform: Platform; url: string } | null>(null);
  useEffect(() => {
    const preview = devPreview();
    if (preview) return setStore({ platform: preview, url: '#' });
    const platform = phonePlatform();
    const url = platform && STORE_URLS[platform];
    setStore(platform && url ? { platform, url } : null);
  }, []);
  return store;
}

/** `band`: Home's full-width strip behind the card (its classes), drawn only with the card. `uiLocation`: where it
 *  sits, for `click_app_store` (else the page on show). */
export function GetTheApp({ className = '', band, uiLocation }: { className?: string; band?: string; uiLocation?: UiLocation }) {
  const store = useStore();
  const { t } = useUi();
  if (!store) return null;
  const title = store.platform === 'ios' ? t.appForIphone : t.appForAndroid;
  const card = (
    <section aria-label={title} className={`overflow-hidden rounded-[14px] bg-surface-card shadow-card ${className}`} {...viewAttrs({ content_type: 'app', ui_location: uiLocation ?? currentPageType() ?? 'home' })}>
      <div className="flex items-center gap-3 px-4 pt-4">
        <img src={LOGO_SRC} alt="" className="h-9 w-9 shrink-0 rounded-[9px]" />
        <div className="flex min-w-0 flex-col">
          <h2 className="m-0 font-display text-[15px] font-semibold leading-5 text-deep-lake">{title}</h2>
          <span className="font-body text-[13px] leading-5 text-stone-grey">{t.appFreeNoAccount}</span>
        </div>
      </div>
      <p className="m-0 px-4 pt-3 font-body text-[14px] leading-5 text-deep-lake">{t.appPitch}</p>
      <div className="px-4 pb-4 pt-3">
        <a
          href={store.url}
          target="_blank"
          rel="noopener noreferrer"
          className={LINK}
          {...linkAttrs('event')}
          onClick={() => track('click_app_store', { store_name: store.platform === 'ios' ? 'app_store' : 'google_play', ui_location: uiLocation ?? currentPageType() ?? 'home' })}
        >
          {store.platform === 'ios' ? t.appStore : t.googlePlay}
          <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
        </a>
      </div>
    </section>
  );
  if (!band) return card;
  return (
    <div className={band}>
      <div className="hm-wrap px-5 pt-6">{card}</div>
    </div>
  );
}
