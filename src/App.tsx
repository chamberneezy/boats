import { useEffect } from 'react';
import { Outlet, Route, Routes, useLocation, useNavigationType } from 'react-router';
import { ConsentBanner } from './analytics/ConsentBanner';
import { TrackedNavigate } from './analytics/TrackedNavigate';
import { AppHeader, HomeBar } from './components/AppHeader';
import { MenuPanel, MenuProvider } from './components/Menu';
import { useMenu } from './menu';
import { useDocumentLang } from './useDocumentLang';
import { AboutPage } from './pages/AboutPage';
import { LegalPage } from './pages/LegalPage';
import { PierPage } from './pages/PierPage';
import { RoutePage } from './pages/RoutePage';
import { PlannerPage } from './pages/PlannerPage';
import { AccountPage } from './pages/AccountPage';
import { HelpPage } from './pages/HelpPage';
import { ComingSoonPage } from './pages/ComingSoonPage';
import { HomePage } from './pages/HomePage';
import { HomeProposalIndex, HomeProposalPage, PREVIEW_HOME_PATH } from './pages/HomeProposalPage';
import { SchedulesPage } from './pages/SchedulesPage';
import { LakesPage } from './pages/LakesPage';
import { LakeGuidePage } from './pages/LakeGuidePage';
import { SearchPage } from './pages/SearchPage';
import { TripPage } from './pages/TripPage';
import { ABOUT_PATH, ACCOUNT_PATH, COMING_SOON_PATH, HELP_PATH } from './routes';
import { GUIDE_LANGS } from './guides/guides';
import { guideRouteIn, lakePageRouteIn, lakesPathIn, LANGS, pagePathIn, UI_LANGS } from './i18n/i18n';
import { HOME_IS_COMING_SOON as COMING_SOON_HOME, homePathIn } from './siteHome';

// New pages open at the top; going back or forward keeps the browser's own scroll position.
function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo({ top: 0 });
  }, [pathname, navigationType]);
  return null;
}

function Layout() {
  const { open } = useMenu();
  useDocumentLang();
  return (
    <>
      <MenuPanel />
      {/* Outside the page wrapper: the wrapper is moved with `translate`, which would unpin a fixed bar. */}
      <HomeBar />
      {/* An open menu pushes the page aside: on phones it slides fully out of view to the left (the menu fills
          the screen), on desktop the page narrows by the drawer's 400px so nothing is covered. */}
      <div
        className={`relative min-h-screen bg-surface-page text-deep-lake transition-[margin,translate] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          open ? '-translate-x-full rtl:translate-x-full md:translate-x-0 md:rtl:translate-x-0 md:me-[400px]' : ''
        }`}
      >
        <ScrollToTop />
        <AppHeader />
        <Outlet />
      </div>
      {/* Analytics' consent banner: nothing at all unless analytics is switched on (VITE_GTM_ID). */}
      <ConsentBanner />
    </>
  );
}

function App() {
  return (
    <MenuProvider>
      <Routes>
      {/* Full-screen, outside the Layout: no header, no menu. */}
      <Route path={COMING_SOON_PATH} element={<ComingSoonPage />} />
      {COMING_SOON_HOME && <Route path="/" element={<ComingSoonPage />} />}
      <Route element={<Layout />}>
        {/* lacusapp.ch before launch (VITE_COMING_SOON_HOME, `npm run build:site`): Home is the
            coming-soon page, served as the domain's own index.html; everything else is live. */}
        {!COMING_SOON_HOME && <Route path="/" element={<HomePage />} />}
        {/* Home in German, French, Italian and Swiss German (2026-12-24): /de, /fr, /it, /gsw. */}
        {!COMING_SOON_HOME &&
          LANGS.filter((lang) => lang !== 'en').map((lang) => <Route key={`${lang}-home`} path={homePathIn(lang)} element={<HomePage key={lang} />} />)}
        <Route path="/schedules" element={<SchedulesPage />} />
        <Route path={HELP_PATH} element={<HelpPage />} />
        <Route path={ABOUT_PATH} element={<AboutPage />} />
        <Route path="/lakes" element={<LakesPage />} />
        <Route path="/lakes/:slug" element={<LakeGuidePage />} />
        {/* The guides in other languages (/de/seen, /de/see/vierwaldstaettersee ...), once one exists. */}
        {GUIDE_LANGS.filter((lang) => lang !== 'en').flatMap((lang) => [
          <Route key={`${lang}-lakes`} path={lakesPathIn(lang)} element={<LakesPage key={lang} lang={lang} />} />,
          <Route key={`${lang}-guide`} path={guideRouteIn(lang)} element={<LakeGuidePage key={lang} lang={lang} />} />,
        ])}
        <Route path="/search/:lake" element={<SearchPage />} />
        <Route path="/trip/:lake" element={<TripPage />} />
        {/* Search, trips, Timetables, Help and About in German, French and Italian (/de/suche/..., /fr/horaires ...). */}
        {/* Legal notice, privacy, and a page per pier and per popular trip (src/places.ts), in every language. */}
        {UI_LANGS.flatMap((lang) => [
          <Route key={`${lang}-legal`} path={pagePathIn('legal', lang)} element={<LegalPage key={`${lang}-legal`} page="legal" />} />,
          <Route key={`${lang}-privacy`} path={pagePathIn('privacy', lang)} element={<LegalPage key={`${lang}-privacy`} page="privacy" />} />,
          <Route key={`${lang}-pier`} path={`${pagePathIn('pier', lang)}/:slug`} element={<PierPage key={lang} />} />,
          <Route key={`${lang}-boat`} path={`${pagePathIn('boat', lang)}/:slug`} element={<RoutePage key={lang} />} />,
          <Route key={`${lang}-planner`} path={pagePathIn('planner', lang)} element={<PlannerPage key={lang} />} />,
        ])}
        {UI_LANGS.filter((lang) => lang !== 'en').flatMap((lang) => [
          <Route key={`${lang}-search`} path={lakePageRouteIn('search', lang)} element={<SearchPage key={lang} />} />,
          <Route key={`${lang}-trip`} path={lakePageRouteIn('trip', lang)} element={<TripPage key={lang} />} />,
          <Route key={`${lang}-schedules`} path={pagePathIn('schedules', lang)} element={<SchedulesPage key={lang} />} />,
          <Route key={`${lang}-help`} path={pagePathIn('help', lang)} element={<HelpPage key={lang} />} />,
          <Route key={`${lang}-about`} path={pagePathIn('about', lang)} element={<AboutPage key={lang} />} />,
        ])}
        <Route path={PREVIEW_HOME_PATH} element={<HomeProposalIndex />} />
        <Route path={`${PREVIEW_HOME_PATH}/:id`} element={<HomeProposalPage />} />
        <Route path={ACCOUNT_PATH} element={<AccountPage />} />
        <Route path="*" element={<TrackedNavigate to="/" reason="unknown_path" />} />
      </Route>
      </Routes>
    </MenuProvider>
  );
}

export default App;
