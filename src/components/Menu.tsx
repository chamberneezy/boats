import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Close, Menu } from '../icons/lacus';
import { PrivacySettingsLink } from '../analytics/ConsentBanner';
import type { EventMap } from '../analytics/events';
import { track, viewAttrs } from '../analytics/track';
import { Link, useLocation } from 'react-router';
import { MenuContext, useMenu } from '../menu';
import { DEFAULT_LAKE_ID } from '../lakes';
import { searchPath } from '../routes';
import { LANG_NAMES, lakesPathIn, pagePathIn, uiLangOf } from '../i18n/i18n';
import { pageInEveryLang } from '../i18n/alternates';
import { PLANNER_TEXT } from '../i18n/plannerText';
import { useUi } from '../i18n/useUi';
import { HOME_IS_COMING_SOON, homePathFor, pageLang } from '../siteHome';
import { LangFlag } from './LangFlag';
import { SiteSearch } from './SiteSearch';
import { StoreBadges } from './StoreBadges';

const LOGO_SRC = `${import.meta.env.BASE_URL}logo-mark.svg`;

// Only what the site has (owner, 2026-10-21): no inert "coming soon" rows, no Account (the apps need
// none) and no Tickets (Lacus sells nothing; tickets come from each lake's operator).

// The menu pushes the page aside, never covering it, from the right, where its button is. Phones: it
// fills the whole screen and the page slides fully out of view to the left. Desktop: a 400px drawer,
// and Layout narrows the page by the same 400px.
export function MenuProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  return <MenuContext.Provider value={{ open, setOpen }}>{children}</MenuContext.Provider>;
}

export function MenuPanel() {
  const { open, setOpen } = useMenu();
  const closeRef = useRef<HTMLButtonElement>(null);
  const close = () => setOpen(false);
  // A menu link: counted (`select_link`), then the menu closes.
  const go = (cta: EventMap['select_link']['cta_id']) => () => {
    track('select_link', { cta_id: cta, ui_location: 'menu' });
    close();
  };
  // In the page's language: a reader of a German guide gets German words and the German pages.
  const location = useLocation();
  const lang = pageLang(location.pathname);
  const { lang: ui, t } = useUi();

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    // On phones the sheet covers the page, which must not scroll behind it; on desktop the page stays usable.
    const isPhone = !window.matchMedia('(min-width: 768px)').matches;
    const previousOverflow = document.body.style.overflow;
    if (isPhone) document.body.style.overflow = 'hidden';
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, setOpen]);

  const row = 'block border-b border-hairline py-4 font-display text-2xl font-medium no-underline';

  return (
    <div
      role="dialog"
      aria-modal={open}
      aria-label={t.menu}
      aria-hidden={!open}
      className={`fixed inset-y-0 end-0 z-50 flex w-full flex-col overflow-y-auto bg-surface-page text-deep-lake transition-[translate,visibility] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:w-[400px] md:shadow-card ${
        open ? 'visible translate-x-0' : 'invisible translate-x-full rtl:-translate-x-full'
      }`}
    >
      <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4 md:px-8 md:pt-6">
        <button
          ref={closeRef}
          type="button"
          onClick={close}
          aria-label={t.closeMenu}
          className="flex h-6 w-6 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-deep-lake"
        >
          <Close className="h-6 w-6" />
        </button>
        <span className="font-display text-base font-medium text-deep-lake">{t.menu}</span>
        <img src={LOGO_SRC} alt="Lacus" className="h-[26px] w-[26px] rounded-md" />
      </div>

      <div className="flex flex-col gap-6 px-5 pb-10 pt-4 md:px-8">
        <SiteSearch open={open} onNavigate={close} />

        <nav aria-label={t.menu} className="flex flex-col border-t border-hairline">
          {!HOME_IS_COMING_SOON && (
            <Link to={homePathFor(lang)} onClick={go('nav_home')} className={`${row} text-deep-lake`}>
              {t.navHome}
            </Link>
          )}
          <Link to={searchPath(DEFAULT_LAKE_ID, undefined, ui)} onClick={go('nav_search')} className={`${row} text-deep-lake`}>
            {t.navSearch}
          </Link>
          <Link to={lakesPathIn(lang)} onClick={go('nav_lakes')} className={`${row} text-deep-lake`}>
            {t.navLakes}
          </Link>
          <Link to={pagePathIn('planner', ui)} onClick={go('nav_planner')} className={`${row} text-deep-lake`}>
            {PLANNER_TEXT[ui].navPlanner}
          </Link>
          <Link to={pagePathIn('schedules', ui)} onClick={go('nav_timetables')} className={`${row} text-deep-lake`}>
            {t.navTimetables}
          </Link>
          <Link to={pagePathIn('help', ui)} onClick={go('nav_help')} className={`${row} text-deep-lake`}>
            {t.navHelp}
          </Link>
          <Link to={pagePathIn('about', ui)} onClick={go('nav_about')} className={`${row} text-deep-lake`}>
            {t.navAbout}
          </Link>
        </nav>

        {/* The page on show in the site's other languages. */}
        <nav aria-label={t.language} className="-mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-[15px]">
          {pageInEveryLang(location.pathname, location.search).map((version) => (
            <Link
              key={version.lang}
              to={version.path}
              onClick={() => {
                if (version.lang !== lang) track('change_language', { from_language: lang, to_language: version.lang, ui_location: 'menu' });
                close();
              }}
              hrefLang={version.lang}
              lang={version.lang}
              aria-current={version.lang === uiLangOf(lang) ? 'true' : undefined}
              className={version.lang === uiLangOf(lang) ? 'font-medium text-deep-lake no-underline' : 'text-alpine-sky no-underline hover:underline'}
            >
              <LangFlag lang={version.lang} />
              {LANG_NAMES[version.lang]}
            </Link>
          ))}
        </nav>

        <section aria-label={t.appCardTitle} className="rounded-2xl bg-surface-card p-5 shadow-card" {...viewAttrs({ content_type: 'app', ui_location: 'menu' })}>
          <h2 className="m-0 font-display text-lg font-medium text-deep-lake">{t.appCardTitle}</h2>
          <p className="mb-4 mt-1 font-body text-[15px] leading-6 text-alpine-sky">{t.appCardText}</p>
          <StoreBadges uiLocation="menu" />
        </section>

        <nav aria-label={`${t.navLegal}, ${t.navPrivacy}`} className="-mt-2 flex flex-wrap gap-x-4 gap-y-1 font-body text-[13px]">
          <Link to={pagePathIn('legal', ui)} onClick={go('nav_legal')} className="text-stone-grey no-underline hover:underline">
            {t.navLegal}
          </Link>
          <Link to={pagePathIn('privacy', ui)} onClick={go('nav_privacy')} className="text-stone-grey no-underline hover:underline">
            {t.navPrivacy}
          </Link>
          {/* The menu closes first: the banner sits below it. */}
          <PrivacySettingsLink className="text-stone-grey" onOpen={close} />
        </nav>
      </div>
    </div>
  );
}

// The hamburger. Its colour is inherited so it suits the bar it sits in; it also closes the menu.
// `large` is the 44px version for a bar where it is the only control.
export function MenuButton({ large = false }: { large?: boolean }) {
  const { open, setOpen } = useMenu();
  const { t } = useUi();
  return (
    <button
      type="button"
      aria-label={t.menu}
      aria-expanded={open}
      onClick={() => {
        if (!open) track('open_menu', {});
        setOpen(!open);
      }}
      className={`flex cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-inherit ${large ? 'h-11 w-11' : 'h-6 w-6'}`}
    >
      <Menu className={large ? 'h-6 w-6' : 'h-5 w-5'} />
    </button>
  );
}
