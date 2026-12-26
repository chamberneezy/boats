// Home (design handoff "design-web/README-Web-Home.md"): the 3D hero of Lake Lucerne, a demo of
// each of the three features, and the directory of the twelve lakes. Every link leads into the
// search.
import { useMemo, useRef } from 'react';
import { CruisesDemo } from '../home/CruisesDemo';
import { CRUISE_LAKES, useCruiseSets } from '../home/cruises';
import { HomeFooter } from '../home/HomeFooter';
import { HomeHero } from '../home/HomeHero';
import { LakeDirectory } from '../home/LakeDirectory';
import { HomeGuide } from '../home/HomeGuide';
import { useHomeText } from '../home/homeText';
import { MapDemo } from '../home/MapDemo';
import { SearchDemo } from '../home/SearchDemo';
import '../home/home.css';
import { useDocumentTitle } from '../useDocumentTitle';
import { useMetaDescription } from '../useMetaDescription';

export function HomePage() {
  const { lang, h } = useHomeText();
  useDocumentTitle(h.docTitle);
  useMetaDescription(lang === 'en' ? null : h.description);
  const cruiseSets = useCruiseSets();

  // Until the cruises have loaded, the lakes the teaser covers carry the tag; then the lakes that
  // really have an upcoming cruise.
  const cruiseLakeIds = useMemo(
    () => new Set(cruiseSets.length ? cruiseSets.map((set) => set.lakeId) : CRUISE_LAKES.map((lake) => lake.id)),
    [cruiseSets],
  );

  // The hero's "Explore Lacus" buttons scroll on to what Lacus does, the first section under it.
  const features = useRef<HTMLDivElement>(null);
  const explore = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    features.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div className="hm">
      <HomeHero onExplore={explore} />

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

          <HomeFooter />
        </div>
      </main>
    </div>
  );
}
