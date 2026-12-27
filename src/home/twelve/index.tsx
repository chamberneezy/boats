// Home under the hero (owner, 2026-12-27: design I, "Twelve lakes", from the design canvas round 2):
// "Twelve lakes." with each lake's name rolling under it and its photo beside, then a chapter per
// lake with its photo, its true shape, the boats on it right now and its real numbers from its own
// published package (loaded only when the chapter comes near), then the whole in numbers, the named
// boats and the apps. Every word in ./text, one file per language; the lake shapes carry the map
// credit behind an ⓘ.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { StoreBadges } from '../../components/StoreBadges';
import { VESSELS } from '../../data/vessels';
import { guideForLake } from '../../guides/guides';
import { guidePathIn, pagePathIn, uiLangOf, type Lang } from '../../i18n/i18n';
import { getPiers } from '../../piers';
import { searchHref } from '../data';
import { dayOf, pickDate, todayInSwitzerland, LAKE_LIST, lakePhoto } from '../proposals/kit';
import { useInView, useLazyLake, usePageVisible, useReducedMotion } from './hooks';
import { LakeShapeNow } from './LakeShape';
import { LucerneDay } from './LucerneDay';
import { pad2, shortDate, twelveLakes, type TwelveLake } from './lakes';
import { useTwelve } from './useTwelve';
import './style.css';

const Arrow = ({ size = 18 }: { size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export default function TwelveLakes() {
  const { lang } = useTwelve();
  const lakes = useMemo(() => twelveLakes(lang), [lang]);
  const reduce = useReducedMotion();
  const pageVisible = usePageVisible();
  const root = useRef<HTMLDivElement>(null);

  // Reveal on scroll: one observer for every [data-rv] element (works the same in Chrome and Safari).
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const items = el.querySelectorAll('[data-rv]');
    if (typeof IntersectionObserver === 'undefined') {
      items.forEach((item) => item.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    items.forEach((item) => io.observe(item));
    return () => io.disconnect();
  }, []);

  return (
    <div ref={root} className={`pp-twelve-lakes${reduce ? ' is-still' : ''}`}>
      <Intro lakes={lakes} reduce={reduce} pageVisible={pageVisible} />
      <Chapters lakes={lakes} reduce={reduce} pageVisible={pageVisible} />
      <Numbers reduce={reduce} pageVisible={pageVisible} />
      <Fleet reduce={reduce} pageVisible={pageVisible} />
      <Apps />
    </div>
  );
}

// ---- 1. "Twelve lakes. Lake …" ----------------------------------------------------------------

function Intro({ lakes, reduce, pageVisible }: { lakes: TwelveLake[]; reduce: boolean; pageVisible: boolean }) {
  const { ui, x } = useTwelve();
  const [ref, inView] = useInView<HTMLElement>('0px');
  const [cur, setCur] = useState(0);
  const [prev, setPrev] = useState(lakes.length - 1);
  const [paused, setPaused] = useState(false);
  const running = !paused && !reduce && inView && pageVisible;
  const curRef = useRef(cur);
  curRef.current = cur;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const c = curRef.current;
      setPrev(c);
      setCur((c + 1) % lakes.length);
    }, 2800);
    return () => window.clearInterval(id);
  }, [running, lakes.length]);

  const lake = lakes[cur];
  // The rolling line is as wide as its column allows: its type shrinks to fit the longest name in
  // the page's language ("Lac des Quatre-Cantons.", "Vierwaldstättersee."), counted in rough
  // widths of a letter (a Chinese or Japanese character about twice a Latin one).
  const rollWidth = useMemo(() => Math.max(...lakes.map((l) => [...`${l.name}.`].reduce((w, ch) => w + (/[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 1 : 0.6), 0))), [lakes]);
  // Only the photos around the current one are in the page, so twelve photos don't load at once.
  const near = new Set([prev, cur, (cur + 1) % lakes.length, (cur + 2) % lakes.length]);

  return (
    <section ref={ref} className="tl-intro" aria-labelledby="tl-intro-title">
      <div className="tl-wrap">
        <div className="tl-intro-grid">
          <div className="tl-intro-text">
            <div className="tl-eb">{x.introEyebrow}</div>
            <h2 id="tl-intro-title" className="tl-head">
              <span className="tl-sr">{x.introSr}</span>
              <span className="tl-head-line" aria-hidden="true">
                {x.introLine}
              </span>
              <span className="tl-head-roll" aria-hidden="true">
                <span className="tl-roller" style={{ '--roll-w': rollWidth.toFixed(2) } as CSSProperties}>
                  {lakes.map((l, i) => (
                    <span key={l.id} className={`tl-word${i === cur ? ' is-cur' : i === prev ? ' is-prev' : ''}`}>
                      {l.name}.
                    </span>
                  ))}
                </span>
              </span>
            </h2>
            <div className="tl-photo-phone" aria-hidden="true">
              {lakes.map((l, i) =>
                near.has(i) ? <img key={l.id} className={`tl-ph${i === cur ? ' is-cur' : ''}`} src={l.photo} alt="" decoding="async" /> : null,
              )}
              <span className="tl-tag">{lake.name}</span>
            </div>

            <p className="tl-lede">{x.lede}</p>
            <div className="tl-cta-row">
              <a className="tl-cta" href={searchHref(lake.id, null, null, ui)}>
                {x.searchOn(lake.inSentence)}
                <Arrow />
              </a>
              {!reduce && (
                <button type="button" className="tl-icon-btn" aria-label={paused ? x.playNames : x.pauseNames} onClick={() => setPaused((p) => !p)}>
                  {paused ? (
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                      <path d="M7 5l12 7-12 7z" />
                    </svg>
                  ) : (
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M9 5v14M15 5v14" />
                    </svg>
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="tl-stack">
            <div className="tl-stack-big">
              {lakes.map((l, i) =>
                near.has(i) ? <img key={l.id} className={`tl-ph${i === cur ? ' is-cur' : ''}`} src={l.photo} alt={i === cur ? `${l.name}` : ''} decoding="async" /> : null,
              )}
              <span className="tl-tag">{lake.name}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---- 2. The chapter bar and the twelve chapters ------------------------------------------------------

function Chapters({ lakes, reduce, pageVisible }: { lakes: TwelveLake[]; reduce: boolean; pageVisible: boolean }) {
  const { x } = useTwelve();
  const [act, setAct] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLDivElement>(null);

  // On phones Home's own bar (logo, menu) slides in at the top while the page moves up; the chapter
  // bar then sits just below it instead of under it (same rule and thresholds as HomeBar).
  const [underHomeBar, setUnderHomeBar] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const update = () => {
      const y = window.scrollY;
      const hero = document.querySelector('.hm-hero');
      const past = hero ? hero.getBoundingClientRect().bottom < 0 : y > 0;
      if (!past) setUnderHomeBar(false);
      else if (y < last - 6) setUnderHomeBar(true);
      else if (y > last + 6) setUnderHomeBar(false);
      if (Math.abs(y - last) > 6) last = y;
    };
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const el = wrap.current;
      if (!el) return;
      const h = window.innerHeight;
      let a = 0;
      el.querySelectorAll<HTMLElement>('[data-ch]').forEach((ch, i) => {
        if (ch.getBoundingClientRect().top < h * 0.5) a = i;
      });
      setAct(a);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  // Keep the current chip in view inside the bar (never scrolls the page).
  useEffect(() => {
    const bar = chips.current;
    const chip = bar?.querySelectorAll<HTMLElement>('.tl-chip')[act];
    if (!bar || !chip) return;
    const left = chip.offsetLeft - bar.clientWidth / 2 + chip.clientWidth / 2;
    bar.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
  }, [act, reduce]);

  const go = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    document.getElementById(`tl-${id}`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  let light = 0;
  return (
    <div ref={wrap} className="tl-chapters">
      <nav className={`tl-bar${underHomeBar ? ' is-under' : ''}`} aria-label={x.barLabel}>
        <div className="tl-bar-in">
          <span className="tl-bar-count" dir="ltr">
            {pad2(act + 1)} / {lakes.length}
          </span>
          <div ref={chips} className="tl-chips">
            {lakes.map((l, i) => (
              <a key={l.id} className="tl-chip" href={`#tl-${l.id}`} aria-current={i === act ? 'true' : undefined} onClick={(e) => go(e, l.id)}>
                {l.chip}
              </a>
            ))}
          </div>
        </div>
        <div className="tl-bar-prog">
          <div style={{ width: `${((act + 1) / lakes.length) * 100}%` }} />
        </div>
      </nav>
      {lakes.map((lake, i) => {
        const dark = i % 2 === 1;
        const variant = dark ? 0 : light++;
        return <Chapter key={lake.id} lake={lake} idx={i} count={lakes.length} dark={dark} variant={variant} reduce={reduce} pageVisible={pageVisible} />;
      })}
    </div>
  );
}

interface ChapterProps {
  lake: TwelveLake;
  idx: number;
  count: number;
  dark: boolean;
  variant: number;
  reduce: boolean;
  pageVisible: boolean;
}

function Chapter({ lake, idx, count, dark, variant, reduce, pageVisible }: ChapterProps) {
  const { lang, ui, x, locale } = useTwelve();
  const [nearRef, near] = useInView<HTMLElement>('900px 0px', true);
  const [viewRef, inView] = useInView<HTMLDivElement>('0px');
  const { index, shape, state } = useLazyLake(lake.id, near);
  const failed = state === 'failed';
  const isLucerne = lake.id === 'lake-lucerne';

  const stats = useMemo(() => {
    if (!index) return null;
    const ids = new Set(getPiers(lake.id).map((p) => p.id));
    const count = (date: string) => dayOf(index, date).trips.filter((trip) => trip.calls.some((c) => ids.has(c.stopId))).length;
    const today = pickDate(index, 'today');
    const summer = pickDate(index, 'summer');
    return { today: count(today), todayIsToday: today === todayInSwitzerland(), todayDate: today, summer: count(summer), summerDate: summer };
  }, [index, lake.id]);

  const piers = getPiers(lake.id).length;
  const head = (
    <div className="tl-eb tl-ch-eb">
      <bdi dir="ltr">
        {pad2(idx + 1)} / {count}
      </bdi>{' '}
      · {x.where[lake.id]}
    </div>
  );
  const mood = x.mood[lake.id];

  const statBlock = (
    <div className="tl-stats">
      <div className="tl-stat">
        <b>{piers}</b>
        <span>{lake.shared ? x.piersWith(lake.shared) : x.piers}</span>
      </div>
      {!failed && (
        <div className="tl-stat">
          <b>{stats ? stats.today : <span className="tl-skel tl-skel--num" aria-hidden="true" />}</b>
          <span>{stats && !stats.todayIsToday ? x.tripsOn(shortDate(stats.todayDate, locale)) : x.tripsToday}</span>
        </div>
      )}
      {!failed && (
        <div className="tl-stat">
          <b>{stats ? stats.summer : <span className="tl-skel tl-skel--num" aria-hidden="true" />}</b>
          <span>{stats ? x.onSummerWednesday(shortDate(stats.summerDate, locale)) : x.onSummerDay}</span>
        </div>
      )}
    </div>
  );

  const factLine = (
    <>
      {lake.fact && (
        <p className="tl-fact">
          <span className="tl-eb tl-eb--sm">{x.factLabel} · </span>
          {lake.fact}
        </p>
      )}
      {(lake.areaKm2 || lake.maxDepthM) && (
        <p className="tl-dims">
          {lake.areaKm2 ? x.areaKm2(lake.areaKm2.toLocaleString(locale)) : ''}
          {lake.areaKm2 && lake.maxDepthM ? ' · ' : ''}
          {lake.maxDepthM ? x.deepest(lake.maxDepthM.toLocaleString(locale)) : ''}
        </p>
      )}
    </>
  );

  const links = (
    <div className="tl-links">
      <a className="tl-ghost" href={searchHref(lake.id, null, null, ui)}>
        {x.searchOn(lake.inSentence)}
        <Arrow size={16} />
      </a>
      <Link className="tl-textlink" to={guidePathIn(lake.id, guideLang(lake.id, lang))}>
        {x.guideLink(lake.inSentence)}
      </Link>
    </div>
  );

  const shapeCard = (tone: 'light' | 'dark', maxHeight: number) => (
    <LakeShapeNow
      lakeId={lake.id}
      lakeName={lake.inSentence}
      index={index}
      shape={shape}
      failed={failed}
      active={inView && pageVisible}
      reduce={reduce}
      tone={tone}
      maxHeight={maxHeight}
    />
  );

  if (dark) {
    return (
      <section ref={nearRef} id={`tl-${lake.id}`} data-ch={idx} className="tl-ch tl-ch--dark" aria-label={lake.name}>
        <img className="tl-ch-bg tl-zoom tl-rv" data-rv="" src={lake.photo} alt={`${lake.name}`} loading="lazy" decoding="async" />
        <div className="tl-ch-shade" aria-hidden="true" />
        <div ref={viewRef} className="tl-wrap tl-ch-dark-in">
          {head}
          {lake.word && (
            <div className="tl-lake-word tl-rv" data-rv="">
              {lake.word}
            </div>
          )}
          <h3 className={`tl-name${lake.word ? '' : ' tl-name--full'} tl-rv`} data-rv="">
            {lake.title}
          </h3>
          <div className="tl-dark-grid">
            <div className="tl-dark-left tl-rv tl-rv--late" data-rv="">
              {lake.local && <div className="tl-local">{lake.local}</div>}
              <div className="tl-dark-shape">{shapeCard('dark', 260)}</div>
            </div>
            <div className="tl-card tl-rv tl-rv--late" data-rv="">
              <p className="tl-mood tl-mood--sm">{mood}</p>
              {factLine}
              {statBlock}
              {links}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      ref={nearRef}
      id={`tl-${lake.id}`}
      data-ch={idx}
      className={`tl-ch tl-ch--light${variant % 2 ? ' is-alt' : ''}`}
      aria-label={lake.name}
    >
      <div ref={viewRef} className="tl-wrap">
        {head}
        <div className="tl-title-row">
          {lake.word && (
            <span className="tl-lake-word tl-rv" data-rv="">
              {lake.word}
            </span>
          )}
          <h3 className={`tl-name${lake.word ? '' : ' tl-name--full'} tl-rv`} data-rv="">
            {lake.title}
          </h3>
          {lake.local && (
            <span className="tl-local tl-local--light tl-rv tl-rv--late" data-rv="">
              {lake.local}
            </span>
          )}
        </div>
        <div className={`tl-g2${variant % 2 ? ' is-flip' : ''}`}>
          <div className="tl-media">
            <div className="tl-win tl-rv" data-rv="">
              <img className="tl-zoom" src={lake.photo} alt={`${lake.name}`} loading="lazy" decoding="async" />
            </div>
            {!isLucerne && <div className="tl-shape-inset">{shapeCard('light', 230)}</div>}
          </div>
          <div className="tl-copy tl-rv tl-rv--late" data-rv="">
            <p className="tl-mood">{mood}</p>
            {factLine}
            {statBlock}
            {links}
          </div>
        </div>
        {isLucerne && <LucerneDay index={index} shape={shape} failed={failed} reduce={reduce} pageVisible={pageVisible} />}
      </div>
    </section>
  );
}

/** The guide in the page's language when it has one (Swiss German: Lucerne only), else Standard
 *  German for Swiss German pages, else English. */
function guideLang(lakeId: string, lang: Lang): Lang {
  if (guideForLake(lakeId, lang)) return lang;
  const ui = uiLangOf(lang);
  return guideForLake(lakeId, ui) ? ui : 'en';
}

// ---- 3. The twelve lakes in numbers -------------------------------------------------------------------------

const DRIFT: { lake: string; evening?: boolean; top: string; left: string; w: number; h: number; r: string; d: string; p: string }[] = [
  { lake: 'lake-geneva', evening: true, top: '-10px', left: '70%', w: 230, h: 160, r: '5deg', d: '9s', p: '60px' },
  { lake: 'lake-brienz', top: '210px', left: '2%', w: 170, h: 220, r: '-6deg', d: '11s', p: '90px' },
  { lake: 'lake-lugano', evening: true, top: '400px', left: '74%', w: 200, h: 250, r: '4deg', d: '10s', p: '40px' },
  { lake: 'lake-maggiore', top: '640px', left: '8%', w: 240, h: 160, r: '-3deg', d: '12s', p: '110px' },
  { lake: 'lake-murten', top: '50px', left: '52%', w: 120, h: 90, r: '-8deg', d: '8s', p: '130px' },
  { lake: 'lake-thun', top: '700px', left: '84%', w: 130, h: 96, r: '7deg', d: '13s', p: '70px' },
];

function useCountUp(to: number, run: boolean, reduce: boolean) {
  const [k, setK] = useState(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) {
      setK(1);
      return;
    }
    if (!run) return;
    const t0 = performance.now();
    let raf = requestAnimationFrame(function step(now) {
      const p = Math.min(1, (now - t0) / 1800);
      setK(1 - Math.pow(1 - p, 3));
      if (p < 1) raf = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(raf);
  }, [run, reduce]);
  return Math.round(to * k);
}

function Numbers({ reduce, pageVisible }: { reduce: boolean; pageVisible: boolean }) {
  const { ui, x } = useTwelve();
  const [ref, seen] = useInView<HTMLElement>('0px 0px -20% 0px', true);
  const [liveRef, inView] = useInView<HTMLDivElement>('0px');
  const vessels = Object.values(VESSELS);
  const pierCount = useMemo(() => new Set(LAKE_LIST.flatMap((l) => getPiers(l.id).map((p) => p.id))).size, []);
  const rows = [
    { to: LAKE_LIST.length, label: x.numLakes, ml: '0%' },
    { to: pierCount, label: x.numPiers, ml: '30%' },
    { to: vessels.length, label: x.numBoats, ml: '6%' },
    { to: vessels.filter((v) => v.type === 'steam').length, label: x.numSteamers, ml: '36%' },
  ];
  return (
    <section ref={ref} className="tl-numbers" aria-labelledby="tl-numbers-title">
      <div className="tl-wrap">
        <div className="tl-eb">{x.numbersEyebrow}</div>
        <h2 id="tl-numbers-title" className="tl-h2">
          {x.numbersTitle[0]} <span className="tl-pill tl-pill--h2">{x.numbersTitle[1]}</span>
        </h2>
        <div ref={liveRef} className={`tl-num-field${inView && pageVisible && !reduce ? ' is-live' : ''}`}>
          {DRIFT.map((p) => (
            <div key={p.lake} className="tl-par" style={{ top: p.top, left: p.left, width: p.w, '--p': p.p } as CSSProperties}>
              <img className="tl-drift" src={lakePhoto(p.lake, p.evening)} alt="" loading="lazy" decoding="async" style={{ height: p.h, '--r': p.r, '--d': p.d } as CSSProperties} />
            </div>
          ))}
          {rows.map((n) => (
            <CountRow key={n.label} to={n.to} label={n.label} ml={n.ml} run={seen} reduce={reduce} />
          ))}
        </div>
        <p className="tl-num-note">{x.numbersNote}</p>
        <Link className="tl-ghost" to={pagePathIn('planner', ui)}>
          {x.planLink}
          <Arrow size={16} />
        </Link>
      </div>
    </section>
  );
}

function CountRow({ to, label, ml, run, reduce }: { to: number; label: string; ml: string; run: boolean; reduce: boolean }) {
  const v = useCountUp(to, run, reduce);
  return (
    <div className="tl-num" style={{ '--ml': ml } as CSSProperties}>
      <span className="tl-num-v" aria-hidden="true">
        {v}
      </span>
      <span className="tl-num-l" aria-hidden="true">
        {label}
      </span>
      <span className="tl-sr">
        {to} {label}
      </span>
    </div>
  );
}

// ---- 4. The named boats --------------------------------------------------------------------------

function Fleet({ reduce, pageVisible }: { reduce: boolean; pageVisible: boolean }) {
  const { x } = useTwelve();
  const [ref, inView] = useInView<HTMLElement>('0px');
  const vessels = Object.values(VESSELS);
  const steamers = vessels.filter((v) => v.type === 'steam').length;
  const list = reduce ? vessels : [...vessels, ...vessels];
  return (
    <section ref={ref} className="tl-fleet" aria-label={x.fleetLabel}>
      <div className="tl-wrap tl-fleet-head">
        <div className="tl-eb">{x.fleetEyebrow(vessels.length)}</div>
        <div className="tl-fleet-key">
          <span className="tl-fleet-steam">{x.fleetKey(steamers)[0]}</span>
          {x.fleetKey(steamers)[1]}
        </div>
      </div>
      <div className={`tl-mq-wrap${reduce ? ' is-static' : ''}`}>
        <div className={`tl-mq${inView && pageVisible ? '' : ' is-paused'}`}>
          {list.map((v, i) => (
            <span key={`${v.id}-${i}`} className={`tl-mq-item${v.type === 'steam' ? ' is-steam' : ''}`} aria-hidden={i >= vessels.length ? true : undefined}>
              {v.name}
              <span className="tl-mq-dot" aria-hidden="true">
                ·
              </span>
            </span>
          ))}
        </div>
      </div>
      <div className="tl-wrap">
        <p className="tl-fleet-note">{x.fleetNote}</p>
      </div>
    </section>
  );
}

// ---- 5. The apps ---------------------------------------------------------------------------------

function Apps() {
  const { x } = useTwelve();
  return (
    <section className="tl-apps" aria-labelledby="tl-apps-title">
      <div className="tl-wrap tl-apps-grid">
        <div>
          <div className="tl-eb tl-eb--chalk">{x.appsEyebrow}</div>
          <h2 id="tl-apps-title" className="tl-apps-title">
            {x.appsTitle}
          </h2>
          <p className="tl-apps-text">{x.appsText}</p>
          <StoreBadges tone="dark" className="tl-apps-badges" />
        </div>
      </div>
    </section>
  );
}
