// Proposal G, "Only by boat" (round 2 of the design canvas, R07): a sentence pinned over passing lake
// photos, then full-screen cards for places a boat reaches best, stacking as the page scrolls, each
// with its next real boat from that pier (today; else the next day with one, named). Then borders
// crossed by boat, and the apps. Every time comes from the lakes' published timetables.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router';
import { StoreBadges } from '../../../components/StoreBadges';
import { guidePathIn } from '../../../i18n/i18n';
import { findPier } from '../../../piers';
import { pierPagePath } from '../../../places';
import { searchFromPath } from '../../../routes';
import { zurichNow } from '../../../timetable/zurich';
import { LOGO_SRC, searchHref } from '../../data';
import { dayOf, departuresFrom, hhmm, useLakeIndex, useLakeShape } from '../kit';
import { PLACES, boatsAt, focusOn, dayName, directTrips, fullDay, lastStopName, nextDayFrom, useToday, type Place } from './data';
import { LakeMap } from './LakeMap';
import './style.css';

const BASE = import.meta.env.BASE_URL;
const FIRST_MINUTE = 5 * 60; // the clock's slider and its loop start at 05:00
const nowMinute = () => zurichNow().secondsOfDay / 60;
const dur = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
const shortDay = (date: string) =>
  new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// ---- small hooks ---------------------------------------------------------------------------------

function useReducedMotion() {
  const [reduce, setReduce] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return;
    const update = () => setReduce(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduce;
}

function usePageVisible() {
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return visible;
}

function useInView(ref: RefObject<Element | null>, margin = '0px') {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: margin });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, margin]);
  return inView;
}

/** Runs `frame` on scroll and resize (one rAF at a time) while `on`. */
function useScrollFrame(on: boolean, frame: () => void) {
  const latest = useRef(frame);
  useEffect(() => {
    latest.current = frame;
  });
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    const request = () => {
      if (!raf) raf = requestAnimationFrame(() => ((raf = 0), latest.current()));
    };
    request();
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
    };
  }, [on]);
}

// ---- 1. the pinned sentence ----------------------------------------------------------------------

const PASSING = [
  { src: 'lakes/lake-lucerne-dark.jpg', caption: 'Luzern on Lake Lucerne, evening', cls: 'p1' },
  { src: 'lakes/lake-brienz.jpg', caption: 'Lake Brienz', cls: 'p2' },
  { src: 'lakes/lake-lugano.jpg', caption: 'Lugano on Lake Lugano', cls: 'p3' },
  { src: 'lakes/lake-maggiore.jpg', caption: 'The Brissago Islands, Lake Maggiore', cls: 'p4' },
  { src: 'lakes/lake-geneva.jpg', caption: 'Geneva on Lake Geneva', cls: 'p5' },
  { src: 'lakes/lake-biel.jpg', caption: 'Lake Biel at Ligerz', cls: 'p6' },
  { src: 'lakes/lake-constance.jpg', caption: 'Konstanz harbour, Lake Constance', cls: 'p7' },
];

function Pinned({ reduce }: { reduce: boolean }) {
  const section = useRef<HTMLElement>(null);
  const near = useInView(section, '200px');
  useScrollFrame(near && !reduce, () => {
    const el = section.current;
    if (!el) return;
    const vh = window.innerHeight;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--p', clamp(-r.top / Math.max(1, r.height - vh)).toFixed(4));
    el.querySelectorAll<HTMLElement>('.obb-pf').forEach((fig) => {
      const f = fig.getBoundingClientRect();
      fig.style.setProperty('--drift', `${((f.top + f.height / 2 - vh / 2) * -0.28).toFixed(1)}px`);
    });
  });
  const lakes = new Set(PLACES.map((p) => p.lakeId)).size;
  return (
    <section ref={section} className={`obb-pin${reduce ? ' is-settled' : ''}`} aria-labelledby="obb-pin-h">
      {PASSING.map((p) => (
        <figure key={p.cls} className={`obb-pf ${p.cls}`}>
          <img src={`${BASE}${p.src}`} alt="" loading="lazy" decoding="async" />
          <figcaption>{p.caption}</figcaption>
        </figure>
      ))}
      <div className="obb-pin-stage">
        <div className="obb-pin-copy">
          <p className="obb-eb obb-eb--sky">
            {PLACES.length} piers on {lakes} lakes
          </p>
          <h2 id="obb-pin-h" className="obb-pin-h">
            Some places are best reached <span>by boat.</span>
          </h2>
          <p className="obb-pin-l2">A meadow you reach on foot or by boat. Islands with no bridge. A castle in the water.</p>
          <p className="obb-pin-l3">Lacus knows when the next boat calls there.</p>
        </div>
      </div>
    </section>
  );
}

// ---- 2. the stacked place cards ------------------------------------------------------------------

type Mode = 'live' | 'manual' | 'play';

interface Clock {
  t: number; // minutes after midnight, Swiss time (fractional while live)
  mode: Mode;
}

function PlaceCard({ place, n, clock, today, cardRef }: { place: Place; n: number; clock: Clock; today: string; cardRef: (el: HTMLElement | null) => void }) {
  const index = useLakeIndex(place.lakeId);
  const shape = useLakeShape(place.lakeId);
  const day = useMemo(() => (index ? dayOf(index, today) : null), [index, today]);
  const later = useMemo(() => (index ? nextDayFrom(index, place.pierId, today) : null), [index, today, place.pierId]);
  const stop = useMemo(() => index?.pkg.stops.find((s) => s.id === place.pierId) ?? null, [index, place.pierId]);
  const minute = Math.floor(clock.t);
  const next = useMemo(() => (day ? departuresFrom(day, place.pierId, minute, 3) : []), [day, place.pierId, minute]);
  const total = useMemo(() => (day ? departuresFrom(day, place.pierId, 0, 999).length : 0), [day, place.pierId]);
  const boats = useMemo(() => (day && shape ? boatsAt(day, shape, clock.t, place.pierId) : []), [day, shape, clock.t, place.pierId]);
  const heading = boats.filter((b) => b.heading).length;
  const focus = useMemo(
    () => (index && shape ? focusOn(shape, index.pkg.stops, place.photo ? 1.25 : 0.75, place.photo ? 2 : 1.6, place.photo ? 0.4 : 0.6) : null),
    [index, shape, place.photo],
  );

  const at = hhmm(minute);
  const mapLine = !day
    ? `Map of ${place.lakeName}`
    : boats.length === 0
      ? `No boats on ${place.lakeName} at ${at}.`
      : `${boats.length} ${boats.length === 1 ? 'boat' : 'boats'} on ${place.lakeName} at ${at}${heading ? `, ${heading} still to call at ${place.pierName}` : ''}.`;

  // The next-boat block: today's next departure, else the first of the next day with one.
  let block: { label: string; time: string | null; line: string; then: string } | null = null;
  if (index && day) {
    const from = `from ${place.pierName}`;
    if (next.length) {
      const first = next[0];
      const wait = first.at - minute;
      const rest = next.slice(1).map((d) => hhmm(d.at));
      block = {
        label: clock.mode === 'live' ? `Next boat ${from}` : `Next boat ${from} after ${at}`,
        time: hhmm(first.at),
        line: `${wait <= 0 ? 'Leaving now' : `In ${dur(wait)}`} · to ${lastStopName(day, first.trip)}`,
        then: `${rest.length ? `Then ${rest.join(' and ')}` : 'The last one today'} · ${total} ${total === 1 ? 'boat leaves' : 'boats leave'} here today`,
      };
    } else if (later) {
      const first = departuresFrom(later, place.pierId, 0, 999);
      block = {
        label: total ? `No more boats ${from} ${clock.mode === 'live' ? 'today' : `after ${at}`}` : `No boats ${from} today`,
        time: first.length ? hhmm(first[0].at) : null,
        line: first.length ? `${dayName(later.date, today)} · to ${lastStopName(later, first[0].trip)}` : dayName(later.date, today),
        then: `The next day with boats here · ${first.length} ${first.length === 1 ? 'boat leaves' : 'boats leave'} that day`,
      };
    } else {
      block = {
        label: `No boats ${from}`,
        time: null,
        line: `None in the timetable published so far, which runs to ${fullDay(index.pkg.validUntil)}.`,
        then: '',
      };
    }
  }

  const map = shape && stop && focus ? (
    <LakeMap shape={shape} focus={focus} lat={stop.lat} lon={stop.lon} pierName={place.pierName} boats={boats} size={place.photo ? 'inset' : 'panel'} label={`${place.lakeName}, its true shape, with the ${place.pierName} pier marked. ${mapLine}`} />
  ) : null;

  return (
    <article ref={cardRef} className={`obb-card obb-card--${place.tone}${n % 2 ? ' is-flip' : ''}${place.photo ? ' has-photo' : ' has-map'}`} aria-labelledby={`obb-c${n}`} style={{ ['--i' as string]: n }}>
      <div className="obb-ph">
        {place.photo ? (
          <>
            <img className="obb-photo" src={place.photo.src} alt={place.photo.alt} loading="lazy" decoding="async" />
            <span className="obb-tag">{place.photo.caption}</span>
            <div className="obb-inset">
              {map ?? <div className="obb-inset-skel" />}
              <p className="obb-inset-line" aria-hidden="true">
                <span className="obb-inset-pier">{place.pierName}</span> · {mapLine}
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="obb-map-wrap">{map}</div>
            <span className="obb-tag">Map: {place.lakeName}, its true shape</span>
            <p className="obb-map-line" aria-hidden="true">
              {mapLine}
            </p>
          </>
        )}
      </div>

      <div className="obb-tx">
        <p className="obb-eb obb-eb--card">
          {String(n + 1).padStart(2, '0')} ·{' '}
          <Link to={guidePathIn(place.lakeId, 'en')} className="obb-eb-link">
            {place.lakeName}
          </Link>{' '}
          · pier {place.pierName}
        </p>
        <h3 id={`obb-c${n}`} className="obb-h3">
          {place.title}
        </h3>
        <p className="obb-fact">{place.fact}</p>
        {place.source && <p className="obb-src">{place.source}</p>}
        {place.stat && (
          <p className="obb-stat">
            <span className="obb-num">{place.stat.value}</span> <span>{place.stat.caption}</span>
          </p>
        )}

        <div className="obb-next" aria-live="polite">
          {block ? (
            <>
              <p className="obb-eb obb-eb--card">{block.label}</p>
              <div className="obb-next-row">
                {block.time && <span className="obb-num obb-big">{block.time}</span>}
                <span className="obb-next-line">{block.line}</span>
              </div>
              {block.then && <p className="obb-then">{block.then}</p>}
            </>
          ) : (
            <div className="obb-skel" aria-label="Reading the timetable">
              <span />
              <span />
              <span />
            </div>
          )}
        </div>

        <div className="obb-actions">
          <Link className="obb-gold" to={searchFromPath(place.lakeId, place.pierId)}>
            Search trips from {place.pierName}
          </Link>
          <Link className="obb-tl" to={pierPagePath(place.pierId)}>
            {place.pierName} pier page
          </Link>
        </div>
      </div>
    </article>
  );
}

function Places({ reduce, today }: { reduce: boolean; today: string }) {
  const section = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLElement | null)[]>([]);
  const inView = useInView(section);
  const visible = usePageVisible();
  const active = inView && visible;
  const [clock, setClock] = useState<Clock>(() => ({ t: nowMinute(), mode: 'live' }));

  // The clock: live follows Swiss time; play runs through the day, a minute every 140 ms.
  useEffect(() => {
    if (!active) return;
    if (clock.mode === 'live') {
      setClock({ t: nowMinute(), mode: 'live' });
      const timer = window.setInterval(() => setClock({ t: nowMinute(), mode: 'live' }), 2000);
      return () => window.clearInterval(timer);
    }
    if (clock.mode === 'play') {
      const timer = window.setInterval(() => setClock((c) => ({ ...c, t: Math.floor(c.t) + 1 >= 1440 ? FIRST_MINUTE : Math.floor(c.t) + 1 })), 140);
      return () => window.clearInterval(timer);
    }
  }, [clock.mode, active]);
  useEffect(() => {
    if (reduce && clock.mode === 'play') setClock((c) => ({ ...c, mode: 'manual' }));
  }, [reduce, clock.mode]);

  // Stacking: each card sticks a little lower than the one before; a card taller than the screen
  // sticks only once its bottom is in view, so nothing on it is ever hidden. A covered card sinks back.
  const layout = () => {
    const vh = window.innerHeight;
    const barH = bar.current?.offsetHeight ?? 64;
    const step = window.innerWidth < 720 ? 6 : 12;
    const list = cards.current.filter((c): c is HTMLElement => Boolean(c));
    list.forEach((card, i) => {
      const base = barH + (window.innerWidth < 720 ? 8 : 16) + i * step;
      card.style.setProperty('--base', `${base}px`);
      // Phones: keep a stuck card's foot clear of the preview's switcher bar at the bottom.
      card.style.top = `${Math.min(base, vh - card.offsetHeight - (window.innerWidth < 720 ? 76 : 12))}px`;
    });
    if (reduce) return;
    list.forEach((card, i) => {
      const nextCard = list[i + 1];
      if (!nextCard) return;
      const a = card.getBoundingClientRect();
      const b = nextCard.getBoundingClientRect();
      card.style.setProperty('--c', clamp((a.bottom - b.top) / Math.max(1, a.height)).toFixed(3));
    });
  };
  useLayoutEffect(layout);
  useScrollFrame(inView, layout);

  const play = () => setClock((c) => ({ t: Math.floor(c.t), mode: c.mode === 'play' ? 'manual' : 'play' }));
  const shown = hhmm(Math.floor(clock.t));

  return (
    <section ref={section} className={`obb-places${active && !reduce ? ' is-on' : ''}`} aria-labelledby="obb-places-h">
      <h2 id="obb-places-h" className="obb-sr">
        Places a boat reaches best, with the next boat from each pier
      </h2>
      <div ref={bar} className="obb-clock">
        <div className="obb-ctl">
          <div className="obb-clock-day">
            <p className="obb-eb obb-eb--sky">From today’s timetables</p>
            <p className="obb-clock-date">{fullDay(today)}</p>
            <p className="obb-clock-short">{shortDay(today)}</p>
          </div>
          <span className="obb-num obb-clock-time" aria-hidden="true">
            {shown}
          </span>
          <button type="button" className="obb-seg" aria-pressed={clock.mode === 'live'} onClick={() => setClock({ t: nowMinute(), mode: 'live' })}>
            Now
          </button>
          {!reduce && (
            <button type="button" className="obb-ib" aria-label={clock.mode === 'play' ? 'Pause the clock' : 'Run the clock through the day'} onClick={play}>
              {clock.mode === 'play' ? (
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              ) : (
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M7 4l13 8-13 8z" />
                </svg>
              )}
            </button>
          )}
          <input
            className="obb-rng"
            type="range"
            min={FIRST_MINUTE}
            max={1439}
            step={1}
            value={Math.max(FIRST_MINUTE, Math.floor(clock.t))}
            onChange={(e) => setClock({ t: Number(e.target.value), mode: 'manual' })}
            aria-label="Time of day, today"
            aria-valuetext={shown}
          />
        </div>
      </div>

      <div className="obb-stack">
        {PLACES.map((place, n) => (
          <PlaceCard
            key={place.pierId}
            place={place}
            n={n}
            clock={clock}
            today={today}
            cardRef={(el) => {
              cards.current[n] = el;
            }}
          />
        ))}
      </div>
    </section>
  );
}

// ---- 3. borders crossed by boat ------------------------------------------------------------------

const BORDERS = [
  { lakeId: 'lake-geneva', lake: 'Lake Geneva', countries: 'Switzerland and France', from: '8501075', to: '1401730', note: 'From Lausanne’s lakefront to the French shore.', flags: ['CH', 'FR'] },
  { lakeId: 'lake-constance', lake: 'Lake Constance', countries: 'Switzerland, Germany, Austria', from: '8506346', to: '8011121', note: 'The car ferry takes foot passengers too. In the main lake the border has never been agreed.', flags: ['CH', 'DE'] },
  { lakeId: 'lake-lugano', lake: 'Lake Lugano', countries: 'Switzerland and Italy', from: '8505550', to: '1300106', note: 'Campione d’Italia is a piece of Italy on the Swiss shore.', flags: ['CH', 'IT'] },
  { lakeId: 'lake-maggiore', lake: 'Lake Maggiore', countries: 'Switzerland and Italy', from: '8505469', to: '1300091', note: 'Lacus covers the Swiss shore, plus Cannobio in Italy.', flags: ['CH', 'IT'] },
];

function BorderRow({ row, k, today, minute }: { row: (typeof BORDERS)[number]; k: number; today: string; minute: number }) {
  const index = useLakeIndex(row.lakeId);
  const from = findPier(row.from);
  const to = findPier(row.to);
  const next = useMemo(() => {
    if (!index) return undefined;
    const first = directTrips(dayOf(index, today), row.from, row.to, minute)[0];
    if (first) return { date: today, at: first.at, ride: first.ride };
    const later = nextDayFrom(index, row.from, today, row.to);
    const trip = later ? directTrips(later, row.from, row.to, 0)[0] : undefined;
    return later && trip ? { date: later.date, at: trip.at, ride: trip.ride } : null;
  }, [index, today, minute, row.from, row.to]);
  return (
    <Link className="obb-brow" to={searchHref(row.lakeId, from, to)}>
      <span>
        <span className="obb-eb obb-eb--card obb-block">{row.lake}</span>
        <span className="obb-brow-c">{row.countries}</span>
      </span>
      <span className="obb-brow-mid">
        <span className="obb-brow-route">
          {from?.name ?? row.from} → {to?.name ?? row.to}
        </span>
        <span className="obb-brow-note">{row.note}</span>
        <span className="obb-brow-next">
          {next === undefined ? (
            <span className="obb-skel-line" />
          ) : next === null ? (
            'No direct boat in the timetable published so far.'
          ) : (
            <>
              Next direct boat {next.date === today ? 'today' : dayName(next.date, today)}, <span className="obb-tab">{hhmm(next.at)}</span> · {dur(next.ride)} on board
            </>
          )}
        </span>
      </span>
      <svg className="obb-brow-line" aria-hidden="true" viewBox="0 0 270 34" preserveAspectRatio="xMidYMid meet">
        <line x1="4" y1="24" x2="266" y2="24" stroke="#4A90A4" strokeWidth="2" strokeDasharray="2 6" />
        <line x1="135" y1="4" x2="135" y2="32" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
        <text x="122" y="13" textAnchor="end" fontSize="12">
          {row.flags[0]}
        </text>
        <text x="148" y="13" fontSize="12">
          {row.flags[1]}
        </text>
        <circle className="obb-bd" cx="4" cy="24" r="6" fill="currentColor" style={{ animationDelay: `${-1.4 * k}s` }} />
      </svg>
      <svg className="obb-arr" aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </Link>
  );
}

function Borders({ reduce, today }: { reduce: boolean; today: string }) {
  const section = useRef<HTMLElement>(null);
  const inView = useInView(section);
  const visible = usePageVisible();
  const [seen, setSeen] = useState(false);
  const [minute, setMinute] = useState(() => Math.floor(nowMinute()));
  useEffect(() => {
    if (inView) setSeen(true);
    if (!inView || !visible) return;
    setMinute(Math.floor(nowMinute()));
    const timer = window.setInterval(() => setMinute(Math.floor(nowMinute())), 30_000);
    return () => window.clearInterval(timer);
  }, [inView, visible]);
  return (
    <section ref={section} className={`obb-borders${inView && visible && !reduce ? ' is-on' : ''}${seen || reduce ? ' is-seen' : ''}`} aria-labelledby="obb-border-h">
      <div className="obb-wrap">
        <p className="obb-eb obb-eb--card">Four lakes reach another country</p>
        <h2 id="obb-border-h" className="obb-bh">
          Cross a border by boat.
        </h2>
        <p className="obb-bh-p">Same search, same pier names. The border is somewhere out on the water.</p>
        <div className="obb-brows">
          {BORDERS.map((row, k) => (
            <BorderRow key={row.lakeId} row={row} k={k} today={today} minute={minute} />
          ))}
        </div>
        <p className="obb-src obb-src--b">Sources: Wikipedia, Lake Constance (borders) and Campione d’Italia. Times: the lakes’ published timetables.</p>
      </div>
    </section>
  );
}

// ---- 4. the apps ---------------------------------------------------------------------------------

function Apps() {
  return (
    <section className="obb-apps" aria-labelledby="obb-apps-h">
      <div className="obb-wrap obb-two">
        <div>
          <img src={LOGO_SRC} alt="" width="56" height="56" className="obb-logo" />
          <h2 id="obb-apps-h" className="obb-apps-h">
            Every pier on this page, in your pocket.
          </h2>
          <p className="obb-apps-p">The Lacus apps for iPhone and Android are free and need no account. In the app you pick piers on the map of the lake and see every special cruise.</p>
          <StoreBadges tone="dark" />
        </div>
        <div className="obb-apps-ph">
          <img src={`${BASE}lakes/lake-lucerne-dark.jpg`} alt="Luzern by Lake Lucerne in the evening" loading="lazy" decoding="async" />
          <span className="obb-tag">Photo: Luzern, Lake Lucerne</span>
        </div>
      </div>
    </section>
  );
}

export default function OnlyByBoat() {
  const reduce = useReducedMotion();
  const today = useToday();
  return (
    <div className="pp-only-by-boat">
      <Pinned reduce={reduce} />
      <Places reduce={reduce} today={today} />
      <Borders reduce={reduce} today={today} />
      <Apps />
    </div>
  );
}
