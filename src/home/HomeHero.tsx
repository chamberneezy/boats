// The 3D hero at the top of Home (and of every Home design proposal): a page of its own in a frame
// (same origin), paused while scrolled out of view. Its "Explore Lacus" buttons call `onExplore`;
// its logo links to Home, which is this page.
import { useEffect, useRef } from 'react';
import { useReliefFailure } from '../analytics/dataLoad';
import { MenuButton } from '../components/Menu';
import { HERO_SRC } from './data';
import { useHomeText } from './homeText';

export function HomeHero({ onExplore }: { onExplore: () => void }) {
  const { lang, h } = useHomeText();
  const hero = useRef<HTMLIFrameElement>(null);
  const explore = useRef(onExplore);
  explore.current = onExplore;
  // The hero is Lake Lucerne's relief.
  useReliefFailure('lake-lucerne');

  // The hero draws a 3D scene every frame: stop it while it is scrolled out of view.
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

  const wireHero = (frame: HTMLIFrameElement) => {
    try {
      const doc = frame.contentDocument;
      if (!doc) return;
      doc.querySelectorAll('button.cta').forEach((button) => button.addEventListener('click', () => explore.current()));
      doc.getElementById('brand')?.addEventListener('click', (event) => event.preventDefault());
    } catch {
      // A frame that cannot be reached keeps its own behaviour.
    }
  };

  return (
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
  );
}
