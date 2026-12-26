// 3 · The same on twelve lakes, 4 · the fleet drifting by, 5 · the apps, coming soon.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { StoreBadges } from '../../../components/StoreBadges';
import lakeFacts from '../../../data/lakeFacts.json';
import { VESSELS } from '../../../data/vessels';
import { guidePathIn, lakesPathIn, pagePathIn } from '../../../i18n/i18n';
import { allPierPlaces } from '../../../places';
import { LAKE_LIST, lakePhoto } from '../kit';
import { useInView, usePageVisible, useReducedMotion } from './hooks';

interface Facts {
  maxDepthM?: number | null;
  elevationM?: number | null;
  lengthKm?: number | null;
}
const FACTS = (lakeFacts as { lakes: Record<string, Facts> }).lakes;
const DEEPEST = Math.max(...Object.values(FACTS).map((f) => f.maxDepthM ?? 0));

function LakeTile({ id, name, localName }: { id: string; name: string; localName: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -20% 0px' });
  const f = FACTS[id] ?? {};
  const depth = f.maxDepthM ?? null;
  const facts = [f.lengthKm ? `${f.lengthKm} km long` : null, f.elevationM ? `${f.elevationM} m above sea level` : null].filter(Boolean).join(' · ');
  return (
    <Link ref={ref} to={guidePathIn(id, 'en')} className={`pp-how-far__tile${inView ? ' is-in' : ''}`} aria-label={`${name}, guide`}>
      <img src={lakePhoto(id)} alt="" loading="lazy" decoding="async" />
      <span className="pp-how-far__tile-shade" />
      {depth !== null && (
        <>
          <span className="pp-how-far__plumb" aria-hidden="true" style={{ '--depth': (depth / DEEPEST).toFixed(3) } as React.CSSProperties} />
          <span className="pp-how-far__plumb-lab" aria-hidden="true" style={{ '--depth': (depth / DEEPEST).toFixed(3) } as React.CSSProperties}>
            {depth} m
            <small>deepest</small>
          </span>
        </>
      )}
      <span className="pp-how-far__tile-text">
        <span className="pp-how-far__tile-name">{name}</span>
        <span className="pp-how-far__tile-local">{localName}</span>
        {facts && <span className="pp-how-far__tile-facts tabular-nums">{facts}</span>}
      </span>
    </Link>
  );
}

export function TwelveLakes() {
  const piers = allPierPlaces().length;
  return (
    <section className="pp-how-far__three" aria-labelledby="pp-how-far-twelve">
      <div className="pp-how-far__pad">
        <p className="pp-how-far__eyebrow is-dark">Twelve lakes</p>
        <h2 id="pp-how-far-twelve" className="pp-how-far__giant">
          The same,
          <br />
          on twelve lakes.
        </h2>
        <p className="pp-how-far__lede is-dark">
          {piers} piers and their boats, read from the official timetables at 06:00, 12:00 and 18:00 Swiss time. Open a lake for its piers, its popular trips and how to get around; the line on each photo drops to the lake’s deepest point.
        </p>
        <div className="pp-how-far__lakes">
          {LAKE_LIST.map((lake) => (
            <LakeTile key={lake.id} id={lake.id} name={lake.name} localName={lake.localName} />
          ))}
        </div>
        <div className="pp-how-far__lakes-cta">
          <Link to={lakesPathIn('en')} className="pp-how-far__gold">
            See all twelve lakes
          </Link>
          <Link to={pagePathIn('planner', 'en')} className="pp-how-far__link is-dark">
            Or compare popular trips on every lake
          </Link>
        </div>
      </div>
    </section>
  );
}

export function Fleet() {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref);
  const visible = usePageVisible();
  const reduce = useReducedMotion();
  const boats = useMemo(() => Object.values(VESSELS).map((v) => ({ id: v.id, name: v.name, steam: v.type === 'steam' })), []);
  const steamers = boats.filter((b) => b.steam).length;
  const row = (copy: number) =>
    boats.map((b) => (
      <span key={`${copy}-${b.id}`} className={b.steam ? 'is-steam' : undefined}>
        {b.name}
      </span>
    ));
  return (
    <section ref={ref} className="pp-how-far__four" aria-label="Boats in the Lacus catalog">
      {reduce ? (
        <div className="pp-how-far__fleet-still">{row(0)}</div>
      ) : (
        <div className="pp-how-far__marq" aria-hidden="true" style={{ animationPlayState: inView && visible ? 'running' : 'paused' }}>
          {row(0)}
          {row(1)}
        </div>
      )}
      <p className="pp-how-far__pad pp-how-far__fleet-note">
        {boats.length} boats in the Lacus catalog, the {steamers} steamers in Alpine Sky. Boat names appear on a trip where the operator publishes them.
      </p>
    </section>
  );
}

export function Apps() {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref);
  const visible = usePageVisible();
  const reduce = useReducedMotion();
  const [at, setAt] = useState(0);
  const lakes = LAKE_LIST;
  useEffect(() => {
    if (reduce || !inView || !visible) return;
    const timer = window.setInterval(() => setAt((i) => (i + 1) % Math.max(1, lakes.length)), 2600);
    return () => window.clearInterval(timer);
  }, [reduce, inView, visible, lakes.length]);
  return (
    <section ref={ref} className="pp-how-far__five" aria-labelledby="pp-how-far-apps">
      <div className="pp-how-far__pad pp-how-far__apps">
        <div>
          <p className="pp-how-far__eyebrow">The Lacus apps</p>
          <h2 id="pp-how-far-apps" className="pp-how-far__h2">
            Tap the pier you are standing on.
            <br />
            <span className="pp-how-far__soft-light">On </span>
            <span className="pp-how-far__rot pp-how-far__soft-light">
              {lakes.map((lake, i) => {
                const prev = (at + lakes.length - 1) % lakes.length;
                const state = i === at ? 'is-on' : i === prev ? 'is-gone' : '';
                return (
                  <span key={lake.id} className={state} aria-hidden={i !== at}>
                    {lake.name}.
                  </span>
                );
              })}
            </span>
          </h2>
        </div>
        <div>
          <p className="pp-how-far__apps-text">
            In the app you pick piers right on the map and see the special cruises. Free for iPhone and Android, no account needed.
          </p>
          <StoreBadges tone="dark" className="pp-how-far__badges" />
        </div>
      </div>
    </section>
  );
}
