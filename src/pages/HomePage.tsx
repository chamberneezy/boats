// Home (owner, 2026-12-27: design I, "Twelve lakes", replaces the three feature demos and the lake
// directory): the 3D hero of Lake Lucerne, then the twelve lakes, then the guide to boats on Swiss
// lakes with its questions (for riders planning ahead and for search engines), then the footer.
// Every link leads into the search or a lake's guide.
import { useRef } from 'react';
import { usePageView } from '../analytics/usePageView';
import { HomeFooter } from '../home/HomeFooter';
import { HomeHero } from '../home/HomeHero';
import { HomeGuide } from '../home/HomeGuide';
import { useHomeText } from '../home/homeText';
import TwelveLakes from '../home/twelve';
import '../home/home.css';
import { useDocumentTitle } from '../useDocumentTitle';
import { useMetaDescription } from '../useMetaDescription';
import { GetTheApp } from '../components/GetTheApp';

export function HomePage() {
  const { lang, h } = useHomeText();
  useDocumentTitle(h.docTitle);
  usePageView('home');
  useMetaDescription(lang === 'en' ? null : h.description);

  // The hero's "Explore Lacus" buttons scroll on to the twelve lakes, the first section under it.
  const lakes = useRef<HTMLDivElement>(null);
  const explore = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    lakes.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div className="hm">
      <HomeHero onExplore={explore} />

      <main>
        {/* Phones only, once the app is in that store (GetTheApp). */}
        <GetTheApp band="bg-chalk" uiLocation="home" />
        <div ref={lakes}>
          <TwelveLakes />
        </div>

        <div className="hm-wrap">
          <HomeGuide />

          <HomeFooter />
        </div>
      </main>
    </div>
  );
}
