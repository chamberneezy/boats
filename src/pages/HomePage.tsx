// Home (design handoff "design-web/README-Web-Home.md"): the 3D hero of Lake Lucerne, a demo of
// each of the three features, and the directory of the twelve lakes. Every link leads into the
// search.
import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router';
import { PHOTO_CREDITS } from '../data/photoCredits';
import { CruisesDemo } from '../home/CruisesDemo';
import { CRUISE_LAKES, useCruiseSets } from '../home/cruises';
import { HERO_SRC, LOGO_SRC } from '../home/data';
import { LakeDirectory } from '../home/LakeDirectory';
import { HomeGuide } from '../home/HomeGuide';
import { useHomeText } from '../home/homeText';
import { MapDemo } from '../home/MapDemo';
import { SearchDemo } from '../home/SearchDemo';
import '../home/home.css';
import { MenuButton } from '../components/Menu';
import { useDocumentTitle } from '../useDocumentTitle';
import { useMetaDescription } from '../useMetaDescription';
import { lakeNameIn, pagePathIn } from '../i18n/i18n';

const CREDITS = PHOTO_CREDITS;

export function HomePage() {
  const { lang, ui, h, t } = useHomeText();
  useDocumentTitle(h.docTitle);
  useMetaDescription(lang === 'en' ? null : h.description);
  const cruiseSets = useCruiseSets();

  // Until the cruises have loaded, the lakes the teaser covers carry the tag; then the lakes that
  // really have an upcoming cruise.
  const cruiseLakeIds = useMemo(
    () => new Set(cruiseSets.length ? cruiseSets.map((set) => set.lakeId) : CRUISE_LAKES.map((lake) => lake.id)),
    [cruiseSets],
  );

  // The hero draws a 3D scene every frame: stop it while it is scrolled out of view.
  const hero = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const frame = hero.current;
    if (!frame || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      const map = frame.contentWindow as (Window & { __heroPaused?: boolean }) | null;
      if (map) map.__heroPaused = !entries[entries.length - 1].isIntersecting;
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  // The hero is a page of its own in a frame (same origin). Its "Explore Lacus" buttons scroll on
  // to what Lacus does, the first section under it; its logo links to Home, which is this page.
  const features = useRef<HTMLDivElement>(null);
  const explore = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    features.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };
  const wireHero = (frame: HTMLIFrameElement) => {
    try {
      const doc = frame.contentDocument;
      if (!doc) return;
      doc.querySelectorAll('button.cta').forEach((button) => button.addEventListener('click', explore));
      doc.getElementById('brand')?.addEventListener('click', (event) => event.preventDefault());
    } catch {
      // A frame that cannot be reached keeps its own behaviour.
    }
  };

  return (
    <div className="hm">
      <div className="hm-hero">
        {/* The hero's headline is drawn inside its frame; the page's own heading says the same for
            search engines and screen readers. */}
        <h1 className="sr-only">{h.srH1}</h1>
        {/* The hero writes its own copy in the page's language (?lang=, its HERO_TEXT). */}
        <iframe
          key={lang}
          ref={hero}
          src={lang === 'en' ? HERO_SRC : `${HERO_SRC}?lang=${lang}`}
          title={h.heroFrameTitle}
          onLoad={(event) => wireHero(event.currentTarget)}
        />
        {/* The menu, level with the hero's own logo; it scrolls away with the hero. */}
        <div className="hm-hero-menu">
          <MenuButton large />
        </div>
      </div>

      <main>
        <div ref={features} className="hm-dark">
          <div className="hm-wrap">
            <div className="hm-intro">
              <span className="hm-eyebrow">{h.featuresEyebrow}</span>
              <h2 className="hm-intro-title">{h.featuresTitle}</h2>
            </div>
            <SearchDemo />
            <div className="hm-rule" />
            <MapDemo />
            <div className="hm-rule" />
            <CruisesDemo sets={cruiseSets} />
          </div>
        </div>

        <div className="hm-wrap">
          <LakeDirectory cruiseLakeIds={cruiseLakeIds} />
          <HomeGuide />

          <details className="hm-credits">
            <summary>{h.photoCredits}</summary>
            <ul>
              {CREDITS.map(({ lakeId, photo }) => (
                <li key={photo.sourceUrl}>
                  {lakeId ? lakeNameIn(lakeId, lang) : h.cruisesLabel}
                  {lang === 'fr' ? '\u00a0:' : ':'}{' '}
                  <a href={photo.sourceUrl} target="_blank" rel="noreferrer">
                    {photo.title}
                  </a>{' '}
                  {h.creditBy} {photo.author},{' '}
                  <a href={photo.licenseUrl} target="_blank" rel="noreferrer">
                    {photo.license}
                  </a>
                  . {h.resized}
                </li>
              ))}
            </ul>
          </details>

          <footer className="hm-foot">
            <div>
              <img src={LOGO_SRC} alt="" />
              <span>{h.tagline}</span>
            </div>
            <span>
              <Link to={pagePathIn('legal', ui)}>{t.navLegal}</Link> · <Link to={pagePathIn('privacy', ui)}>{t.navPrivacy}</Link> · {h.photosFrom}
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}
