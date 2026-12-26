// 2 to 5 · Every. Lake. Boat. and the apps: large words that slide in with the scroll, counters,
// the twelve lakes over their photos, the boats in the catalog, and a board that spells "coming soon".
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import lakeFacts from '../../../data/lakeFacts.json';
import { VESSELS } from '../../../data/vessels';
import { StoreBadges } from '../../../components/StoreBadges';
import { guidePathIn, UI_LANGS } from '../../../i18n/i18n';
import { getPiers } from '../../../piers';
import { LAKE_LIST, lakePhoto } from '../kit';
import { searchHref } from '../../data';
import { longDate } from './board';
import { Flaps } from './Flap';
import { useActive, useCountUp, useReducedMotion, useViewProgress } from './hooks';

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const inWords = (n: number) => NUMBER_WORDS[n] ?? String(n);

/** A huge word that slides in as it scrolls into view (`from` the left or right). */
function BigWord({ children, id, from = 'left' }: { children: string; id: string; from?: 'left' | 'right' }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useViewProgress(ref);
  return (
    <h2 ref={ref} id={id} className={`sf-big ${from === 'right' ? 'r' : ''}`}>
      {children}
    </h2>
  );
}

function Counter({ value, label }: { value: number; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useCountUp(ref, value);
  return (
    <div ref={ref} className="sf-counter">
      <span className="tn" aria-hidden="true">
        {shown}
      </span>
      <span className="sr-only">{value}</span>
      <p>{label}</p>
    </div>
  );
}

// ---- 2 · Every. -------------------------------------------------------------------------------

export interface SeasonCount {
  date: string;
  trips: number;
}

export function Every({ summer, winter }: { summer: SeasonCount | null; winter: SeasonCount | null }) {
  const lakes = LAKE_LIST.length;
  const piers = useMemo(() => new Set(LAKE_LIST.flatMap((lake) => getPiers(lake.id).map((p) => p.id))).size, []);
  const langs = UI_LANGS.length;
  const lines = [`Every pier on ${inWords(lakes)} Swiss lakes,`, 'every boat in the official timetable,', 'in one calm search,', `in ${inWords(langs)} languages.`];
  const indents = ['0', '7%', '14%', '4%'];
  const total = lines.join(' ').split(' ').length;
  const sentence = useRef<HTMLParagraphElement>(null);
  useViewProgress(sentence);
  let n = 0;

  return (
    <section className="sf-every" aria-labelledby="sf-every-h">
      <div className="sf-pad">
        <BigWord id="sf-every-h">Every.</BigWord>
        <p ref={sentence} className="sf-sentence">
          {lines.map((line, li) => (
            <span key={li} className="sf-line" style={{ paddingInlineStart: indents[li] }}>
              {line.split(' ').map((word, wi) => {
                const a = 0.16 + (0.42 * n++) / total;
                return (
                  <span key={wi} className="w" style={{ '--a': a.toFixed(3) } as CSSProperties}>
                    {word}
                  </span>
                );
              })}
            </span>
          ))}
        </p>
        <div className="sf-counters">
          <Counter value={lakes} label="lakes" />
          <Counter value={piers} label="piers" />
          <Counter value={langs} label="languages" />
        </div>
        <p className="sf-body">
          Timetables are refreshed at 06:00, 12:00 and 18:00 Swiss time, and the operators’ official disruption messages are read every hour through the day.
          {summer && winter && (
            <>
              {' '}
              On Lake Lucerne alone that is <span className="tn">{summer.trips}</span> trips on {longDate(summer.date)} and <span className="tn">{winter.trips}</span> on{' '}
              {longDate(winter.date)}.
            </>
          )}{' '}
          <Link className="sf-ql" to="/help">
            How Lacus works
          </Link>
          {' · '}
          <Link className="sf-ql" to="/boat-trips-switzerland">
            Popular trips on all twelve lakes
          </Link>
        </p>
      </div>
    </section>
  );
}

// ---- 3 · Lake. --------------------------------------------------------------------------------

interface LakeFact {
  maxDepthM: number | null;
  elevationM: number | null;
  facts: { en: string }[];
}
const FACTS = (lakeFacts as unknown as { lakes: Record<string, LakeFact> }).lakes;
// The design's pick of each lake's reviewed facts (by their opening words); the first fact otherwise.
const PREFERRED = ['The Rütli meadow', 'Chillon Castle', 'The lake is long', 'The Rigi', 'The lake lies entirely', 'Rivers from the glaciers', 'It is the largest', 'The lake lies on the language', 'The walled', 'Three countries', "Campione d'Italia", 'Its shore'];
const factOf = (lakeId: string) => {
  const facts = FACTS[lakeId]?.facts ?? [];
  return (facts.find((f) => PREFERRED.some((start) => f.en.startsWith(start))) ?? facts[0])?.en ?? '';
};
const pad2 = (n: number) => String(n).padStart(2, '0');

export function Lakes() {
  const stage = useRef<HTMLDivElement>(null);
  const active = useActive(stage);
  const reduced = useReducedMotion();
  const [at, setAt] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  const [hold, setHold] = useState(false);
  const lakes = LAKE_LIST;

  const select = (i: number) => {
    if (i !== at) {
      setPrev(at);
      setAt(i);
    }
  };
  const hover = (i: number) => {
    select(i);
    setHold(true);
  };
  useEffect(() => {
    if (!active || hold || reduced) return;
    const id = window.setTimeout(() => {
      setPrev(at);
      setAt((at + 1) % lakes.length);
    }, 5000);
    return () => window.clearTimeout(id);
  }, [active, hold, reduced, at, lakes.length]);
  // Load the next photo early so the cross-fade never waits.
  useEffect(() => {
    const next = lakes[(at + 1) % lakes.length];
    if (next) new Image().src = lakePhoto(next.id);
  }, [at, lakes]);

  const lake = lakes[at];
  const facts = lake ? FACTS[lake.id] : undefined;
  const stats = lake
    ? [lake.name, facts?.maxDepthM ? `${facts.maxDepthM} m at its deepest` : null, facts?.elevationM ? `${facts.elevationM} m above sea level` : null].filter(Boolean).join(' · ')
    : '';
  const shown = [prev, at].filter((i): i is number => i !== null && i !== at).concat(at);

  return (
    <section id="lakes" className="sf-lakes" aria-labelledby="sf-lake-h">
      <div className="sf-pad sf-lakes-top">
        <p>Twelve lakes, from the Rhine to Ticino. Point at one; open it to find your trip.</p>
        <BigWord id="sf-lake-h" from="right">
          Lake.
        </BigWord>
      </div>
      <div ref={stage} className={`sf-stage ${active ? '' : 'paused'}`}>
        {shown.map((i) => (
          <img key={lakes[i].id} className="ph" src={lakePhoto(lakes[i].id)} alt="" />
        ))}
        <div className="sf-shade" />
        <div className="sf-lpanel" onMouseLeave={() => setHold(false)}>
          <ol>
            {lakes.map((l, i) => (
              <li key={l.id}>
                <Link className={`ln ${i === at ? 'on' : ''}`} to={searchHref(l.id)} onMouseEnter={() => hover(i)} onFocus={() => hover(i)} onBlur={() => setHold(false)}>
                  <span className="tn n">{pad2(i + 1)}</span>
                  {l.name}
                </Link>
              </li>
            ))}
          </ol>
        </div>
        {lake && (
          <div className="sf-linfo" aria-live="polite">
            <p className="tn idx">
              {pad2(at + 1)} / {lakes.length}
            </p>
            <p className="local">{lake.localName}</p>
            <p className="tn stats">{stats}</p>
            <p className="fact">{factOf(lake.id)}</p>
            <Link className="sf-guide" to={guidePathIn(lake.id, 'en')}>
              The {lake.name} guide
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

// ---- 4 · Boat. --------------------------------------------------------------------------------

const BOATS = Object.values(VESSELS);
const STEAMERS = BOATS.filter((b) => b.type === 'steam');
const yearOf = (description: string) => Number(/in service since (\d{4})/.exec(description)?.[1] ?? /built (\d{4})/.exec(description)?.[1] ?? NaN);
const OLDEST = STEAMERS.filter((b) => Number.isFinite(yearOf(b.description))).sort((a, b) => yearOf(a.description) - yearOf(b.description))[0];

export function Boats() {
  const [only, setOnly] = useState<'all' | 'steam'>('all');
  const band = useRef<HTMLDivElement>(null);
  const active = useActive(band);
  const reduced = useReducedMotion();
  const half = Math.ceil(BOATS.length / 2);
  const rows = [BOATS.slice(0, half), BOATS.slice(half)];

  return (
    <section className="sf-boats" aria-labelledby="sf-boat-h">
      <div className="sf-pad">
        <BigWord id="sf-boat-h">Boat.</BigWord>
        <div className="sf-boatgrid">
          <p className="sf-statement">
            {inWords(STEAMERS.length).replace(/^./, (c) => c.toUpperCase())} paddle steamers on Lakes Lucerne, Zurich and Geneva
            {OLDEST ? `; the oldest, ${OLDEST.name}, has been in service since ${yearOf(OLDEST.description)}.` : '.'}
          </p>
          <div>
            <p className="sf-body">Lacus shows a trip’s boat by name wherever the operator publishes which boat runs it, with what is on board: a restaurant, a lift, an open deck.</p>
            <p className="sf-source">Source: the operators’ own fleet pages.</p>
          </div>
        </div>
        <div role="group" aria-label="Show boats" className="sf-segs light">
          <button type="button" className="seg" aria-pressed={only === 'all'} onClick={() => setOnly('all')}>
            All {BOATS.length} boats
          </button>
          <button type="button" className="seg" aria-pressed={only === 'steam'} onClick={() => setOnly('steam')}>
            {STEAMERS.length} paddle steamers
          </button>
        </div>
      </div>
      <p className="sr-only">Boats in Lacus: {BOATS.map((b) => b.name).join(', ')}.</p>
      <div ref={band} className={`mqw ${active && !reduced ? '' : 'paused'} ${reduced ? 'still' : ''}`} aria-hidden="true">
        {rows.map((list, r) => (
          <div key={r} className={`mq ${r ? 'rev' : ''}`}>
            {(reduced ? list : [...list, ...list]).map((b, i) => (
              <span key={i} className={`fn ${b.type === 'steam' ? 'steam' : ''} ${only === 'steam' && b.type !== 'steam' ? 'dim' : ''}`}>
                {b.name}
              </span>
            ))}
          </div>
        ))}
      </div>
      <p className="sf-pad sf-source sf-legend">All {BOATS.length} boats in Lacus are on Lakes Lucerne, Zurich and Geneva. Paddle steamers in Deep Lake, the other boats in Alpine Sky. Point at the line to stop it.</p>
    </section>
  );
}

// ---- 5 · The apps ------------------------------------------------------------------------------

const SOON = 'COMING SOON';

export function Apps() {
  const reduced = useReducedMotion();
  const board = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);
  useViewProgress(board, (p) => {
    const next = Math.max(0, Math.min(SOON.length, Math.floor((p - 0.08) / 0.024)));
    setCount((c) => (c === next ? c : next));
  });
  const text = SOON.slice(0, count);
  return (
    <section className="sf-apps" aria-labelledby="sf-apps-h">
      <div className="sf-pad sf-appsgrid">
        <div>
          <div ref={board}>
            <Flaps className="sf-soon" text={text} length={SOON.length} step={0} fit={{ max: 40, gap: 4 }} reduced={reduced} />
          </div>
          <h2 id="sf-apps-h" className="sf-appsh">
            The Lacus app is coming soon.
          </h2>
        </div>
        <div>
          <p className="sf-appsbody">Tap piers on the map of every lake, see the special cruises, from fondue nights to full moon trips, and the next boats from any pier. Free, for iPhone and Android, with no account.</p>
          <StoreBadges tone="dark" />
        </div>
      </div>
    </section>
  );
}
