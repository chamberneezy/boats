import { useEffect, useState } from 'react';
import { Back } from '../icons/lacus';
import { Link, matchPath, useLocation, useNavigate } from 'react-router';
import { DEFAULT_LAKE_ID } from '../lakes';
import { guideRouteIn, lakePageRouteIn, lakesPathIn, LANGS, pagePathIn, UI_LANGS, uiLangOf } from '../i18n/i18n';
import { useUi } from '../i18n/useUi';
import { ACCOUNT_PATH, searchPath } from '../routes';
import { MenuButton } from './Menu';
import type { EventMap } from '../analytics/events';
import { track } from '../analytics/track';
import { HOME_IS_COMING_SOON, homePathFor, isHomePath, pageLang } from '../siteHome';

const LOGO_SRC = `${import.meta.env.BASE_URL}logo-mark.svg`;

type Section = 'home' | 'search' | 'trip' | 'lakes' | 'schedules' | 'account' | 'other';

// The lakes overview and guides in every language (/lakes, /de/seen, /fr/lac/leman ...).
const LAKES_PATTERNS = LANGS.flatMap((lang) => [lakesPathIn(lang), guideRouteIn(lang)]);
// Timetables, trips and the search in every language (/schedules, /de/fahrplaene, /fr/trajet/leman ...).
const PATTERNS = (make: (lang: (typeof UI_LANGS)[number]) => string) => UI_LANGS.map(make);
const SCHEDULES_PATTERNS = PATTERNS((lang) => pagePathIn('schedules', lang));
const TRIP_PATTERNS = PATTERNS((lang) => lakePageRouteIn('trip', lang));
const SEARCH_PATTERNS = PATTERNS((lang) => lakePageRouteIn('search', lang));
const matchesAny = (patterns: string[], pathname: string) => patterns.some((pattern) => matchPath(pattern, pathname));

function sectionOf(pathname: string): Section {
  if (isHomePath(pathname) || pathname.startsWith('/preview/home')) return 'home';
  if (matchesAny(SCHEDULES_PATTERNS, pathname)) return 'schedules';
  if (pathname.startsWith('/lakes') || matchesAny(LAKES_PATTERNS, pathname)) return 'lakes';
  if (pathname.startsWith(ACCOUNT_PATH)) return 'account';
  if (matchesAny(TRIP_PATTERNS, pathname)) return 'trip';
  if (matchesAny(SEARCH_PATTERNS, pathname)) return 'search';
  return 'other';
}

// Shown while the page is near the top or moving up, away while it moves down: Home's phone bar.
function useShownOnScrollUp(): boolean {
  const [shown, setShown] = useState(true);
  useEffect(() => {
    let last = window.scrollY;
    const update = () => {
      const y = window.scrollY;
      // A few pixels of slack, so a resting thumb does not flick it in and out.
      if (y < 56) setShown(true);
      else if (y < last - 6) setShown(true);
      else if (y > last + 6) setShown(false);
      if (Math.abs(y - last) > 6) last = y;
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return shown;
}

// Every page but Home (owner, 2026-12-15: one design throughout): Home's own bar, in Deep Lake with the
// chalk logo on the left and the menu button on the right, on every screen size. Desktop adds the main
// links and the bar scrolls away with the page (nothing follows the visitor down on desktop); on phones
// it comes back when the page moves up, as Home's does. Solid Deep Lake, not Home's translucent one:
// over these light pages that would turn grey-blue. Phones keep the back arrow on a trip. Links and
// line as the design system's dark NavBar: the current page in Chalk, the others Alpine Sky, a Chalk
// hairline at 18%. On a guide in another language, Lakes opens that language's overview; before
// launch the logo leads there too, and there is no Home link (src/siteHome.ts).
function SiteBar({ section }: { section: Section }) {
  const navigate = useNavigate();
  const location = useLocation();
  const shown = useShownOnScrollUp();
  const lang = pageLang(location.pathname);
  const { t } = useUi();
  const searchTo = searchPath(DEFAULT_LAKE_ID, undefined, uiLangOf(lang));

  // From a trip, back means the page you came from; a direct visit falls back to the search page.
  function goBack() {
    if (location.key !== 'default') navigate(-1);
    else navigate(searchTo);
  }

  // A link in the bar: counted (`select_link`, ui_location `header`).
  const count = (cta: EventMap['select_link']['cta_id']) => () => track('select_link', { cta_id: cta, ui_location: 'header' });

  const linkClass = (active: boolean) =>
    `font-display text-[15px] font-medium no-underline transition-colors ${active ? 'text-chalk' : 'text-alpine-sky hover:text-chalk'}`;

  return (
    <header
      className={`sticky top-0 z-30 border-b border-chalk/[0.18] bg-deep-lake text-chalk transition-[translate] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:static md:translate-y-0 ${
        shown ? 'translate-y-0' : '-translate-y-full'
      }`}
    >
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between ps-5 pe-[9px] md:h-16 md:ps-16 md:pe-[52px]">
        <div className="flex items-center gap-3">
          {section === 'trip' && (
            <button
              type="button"
              onClick={goBack}
              aria-label={t.back}
              className="-ms-1 flex h-9 w-9 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-chalk md:hidden"
            >
              <Back className="h-6 w-6 rtl:-scale-x-100" />
            </button>
          )}
          <Link to={homePathFor(lang)} onClick={count(HOME_IS_COMING_SOON ? 'nav_lakes' : 'nav_home')} className="flex items-center gap-2.5 text-chalk no-underline">
            <img src={LOGO_SRC} alt="" className="h-7 w-7 rounded-md" />
            <span className="font-display text-lg font-medium leading-6 text-inherit">Lacus</span>
          </Link>
        </div>
        {/* The menu button ends the bar on the right, the side its drawer opens on. */}
        <div className="flex items-center gap-4">
          <nav className="hidden gap-6 md:flex" aria-label={t.mainNav}>
            {!HOME_IS_COMING_SOON && (
              <Link to={homePathFor(lang)} onClick={count('nav_home')} className={linkClass(false)}>
                {t.navHome}
              </Link>
            )}
            <Link to={searchTo} onClick={count('nav_search')} aria-current={section === 'search' || section === 'trip' ? 'page' : undefined} className={linkClass(section === 'search' || section === 'trip')}>
              {t.navSearch}
            </Link>
            <Link to={lakesPathIn(lang)} onClick={count('nav_lakes')} aria-current={section === 'lakes' ? 'page' : undefined} className={linkClass(section === 'lakes')}>
              {t.navLakes}
            </Link>
            <Link to={pagePathIn('schedules', uiLangOf(lang))} onClick={count('nav_timetables')} aria-current={section === 'schedules' ? 'page' : undefined} className={linkClass(section === 'schedules')}>
              {t.navTimetables}
            </Link>
          </nav>
          <MenuButton large />
        </div>
      </div>
    </header>
  );
}

// Home's bar, phones only (owner, 2026-10-12). The hero carries the logo and the menu button; once
// the visitor has scrolled past it this bar takes over, in the page's own Deep Lake: logo on the
// left (back to the top), menu on the right. It is away while the page moves down and comes back
// when it moves up, so it never lies on what is being read. Desktop has no bar on Home.
export function HomeBar() {
  const { pathname } = useLocation();
  const isHome = isHomePath(pathname) || pathname.startsWith('/preview/home/');
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!isHome) return;
    let last = window.scrollY;
    const update = () => {
      const y = window.scrollY;
      const hero = document.querySelector('.hm-hero');
      const past = hero ? hero.getBoundingClientRect().bottom < 0 : y > 0;
      // A few pixels of slack, so a resting thumb does not flick it in and out.
      if (!past) setShown(false);
      else if (y < last - 6) setShown(true);
      else if (y > last + 6) setShown(false);
      if (Math.abs(y - last) > 6) last = y;
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [isHome]);

  if (!isHome) return null;
  const toTop = () => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  };
  return (
    <div
      className={`fixed inset-x-0 top-0 z-30 bg-deep-lake/90 text-chalk backdrop-blur-md transition-[translate,opacity,visibility] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:hidden ${
        shown ? 'visible translate-y-0 opacity-100' : 'invisible -translate-y-full opacity-0'
      }`}
    >
      <div className="flex h-14 items-center justify-between ps-5 pe-[9px]">
        <button type="button" onClick={toTop} aria-label="Lacus, back to the top" className="flex cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0 text-inherit">
          <img src={LOGO_SRC} alt="" className="h-7 w-7 rounded-md" />
          <span className="font-display text-lg font-medium leading-6">Lacus</span>
        </button>
        <MenuButton large />
      </div>
    </div>
  );
}

export function AppHeader() {
  const { pathname } = useLocation();
  const section = sectionOf(pathname);
  // Home has no bar in the page: its 3D hero carries the logo and the menu button and fills the
  // first screen; on phones HomeBar takes over once the visitor has scrolled past it.
  if (section === 'home') return null;
  return <SiteBar section={section} />;
}
