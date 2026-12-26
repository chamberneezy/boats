// H · "Your trip, phase by phase": one real Lake Lucerne trip of a published summer day, followed
// before you go, at the pier, on board and after the last boat, on a drawn phone in the app's look.
// Desktop: the phone stays put while the four steps scroll past it, and the scroll moves its clock
// (the countdown, the boat along the lake). Phones: the four steps are swipeable cards that play by
// themselves until touched. Then three example days on three lakes, and the apps (coming soon).
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { hhmm, LAKE_LIST } from '../kit';
import { LOGO_SRC, searchHref } from '../../data';
import { useOnScreen, useReducedMotion } from '../../hooks';
import { findPierInLake, getPiers } from '../../../piers';
import { pierPagePath, routePagePath } from '../../../places';
import { guidePathIn, lakesPathIn } from '../../../i18n/i18n';
import { StoreBadges } from '../../../components/StoreBadges';
import { CategoryGlyph, Phone } from './Phone';
import { PHASES, phaseState } from './phases';
import { longDate, LUCERNE, LUZERN, usePhaseModel, useScenarios, VITZNAU, weekdayOf, type PhaseModel, type Scenario } from './model';
import './style.css';

const PLANNER_PATH = '/boat-trips-switzerland';
const BAND_BG = ['#EDF3F4', '#D5E5EA', '#1D4459', '#16384A'];
const DARK = [false, false, true, true];
const SETTLED = [0, 0.5, 0.45, 0]; // the still frame of each phase (reduced motion, inactive cards)
const PHONE_DUR = [7000, 7000, 10000, 8000];

function useMedia(query: string) {
  const [on, setOn] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const list = window.matchMedia?.(query);
    if (!list) return;
    const update = () => setOn(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return on;
}

/** Adds `is-in` once the element scrolls into view: the big headings rise in. */
function Reveal({ as: Tag = 'h2', className = '', children }: { as?: 'h2' | 'h3'; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [inView, setIn] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIn(true);
          io.disconnect();
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    io.observe(node);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`pp-rv ${inView ? 'is-in' : ''} ${className}`}>
      {children}
    </Tag>
  );
}

const andList = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

// ---- Words of each phase, from the model ---------------------------------------------------------

function subOf(m: PhaseModel, k: number) {
  const from = m.stops[0];
  const to = m.stops[m.stops.length - 1];
  if (k === 0) return `Every boat between two piers, how long it takes and whether you change. From ${from.name} to ${to.name}: ${m.beforeNoon.length} trips before noon on this ${weekdayOf(m.date)}.`;
  if (k === 1)
    return m.platform
      ? `Which pier, and how long until it leaves. At ${from.name}, where boats use several piers, the ${hhmm(from.dep)} leaves from Pier ${m.platform}.`
      : `How long until it leaves, and every stop on the way with its time. The ${hhmm(from.dep)} from ${from.name}.`;
  if (k === 2) return `Every stop on the way with its time, and where the boat is now. ${to.name} at ${hhmm(to.arr)}, ${to.arr - from.dep} minutes after ${from.name}.`;
  return 'When the boats have stopped, Lacus says so plainly, shows the first boat tomorrow and the water taxis you can call.';
}

interface Note {
  phase: number;
  side: 'l' | 'r';
  slot: number; // 0..3, top to bottom
  time: string;
  title: string;
  body: string;
  dot?: boolean;
}

function notesOf(m: PhaseModel, live: { k: number; p: number }): Note[] {
  const st = (k: number) => phaseState(m, k, k === live.k ? live.p : SETTLED[k]);
  const from = m.stops[0];
  const to = m.stops[m.stops.length - 1];
  const s0 = st(0);
  const s1 = st(1);
  const s2 = st(2);
  const s3 = st(3);
  const noon = m.beforeNoon.map((l) => hhmm(l.dep));
  const notes: Note[] = [
    { phase: 0, side: 'l', slot: 0, time: hhmm(s0.clock), title: `${from.name} → ${to.name}`, body: `${hhmm(from.dep)}${m.platform ? ` from Pier ${m.platform}` : ''} · ${to.arr - from.dep} min, no change` },
    {
      phase: 0,
      side: 'r',
      slot: 2,
      time: hhmm(s0.clock),
      title: `${noon.length} trips before noon`,
      body: noon.length <= 6 ? `From ${from.name} at ${andList(noon)}` : `From ${from.name}, the first at ${noon[0]}, the last at ${noon[noon.length - 1]}`,
    },
    { phase: 1, side: 'r', slot: 0, time: hhmm(s1.clock), title: `Leaves in ${Math.max(1, Math.round(from.dep - s1.clock))} min`, body: `${m.platform ? `Pier ${m.platform} · ` : ''}${from.name} · ${hhmm(from.dep)}`, dot: true },
    m.platform
      ? { phase: 1, side: 'l', slot: 2, time: hhmm(s1.clock), title: `Several piers at ${from.name}`, body: 'Lacus shows the pier number wherever a stop has more than one.' }
      : { phase: 1, side: 'l', slot: 2, time: hhmm(s1.clock), title: 'Every stop, every time', body: `${m.stops.length - 2} stops on the way to ${to.name}.` },
    { phase: 2, side: 'l', slot: 1, time: hhmm(s2.clock), title: `Next: ${s2.next.name} ${hhmm(s2.next.arr)}`, body: s2.pos.at ? `At ${s2.pos.at} now` : `Between ${s2.pos.between}` },
    { phase: 2, side: 'r', slot: 3, time: to.name, title: 'Up the Rigi from the pier', body: 'Europe’s first mountain railway starts at Vitznau. It opened on 21 May 1871.' },
  ];
  const lastVitz = m.vitznauDeps[m.vitznauDeps.length - 1];
  if (lastVitz)
    notes.push({
      phase: 3,
      side: 'r',
      slot: 1,
      time: hhmm(s3.clock),
      title: 'The last boat has left',
      body: `Last from ${to.name}: ${hhmm(lastVitz.at)} to ${lastVitz.to}.${m.lastToLuzern !== null ? ` To ${from.name}: ${hhmm(m.lastToLuzern)}.` : ''}`,
    });
  if (m.taxis.length) {
    const names = m.taxis.slice(0, 3).map((t) => t.name);
    const everywhere = m.taxis.slice(0, 3).every((t) => t.piers === 'all');
    notes.push({ phase: 3, side: 'l', slot: 3, time: hhmm(s3.clock), title: 'Water taxi on request', body: `${andList(names)} ${everywhere ? 'serve every pier on the lake' : `can pick you up at ${to.name}`}.` });
  }
  return notes;
}

function NoteCard({ n, className = '', style }: { n: Note; className?: string; style?: CSSProperties }) {
  return (
    <div className={`pp-nc ${className}`} style={style}>
      <div className="pp-nc-in">
        <div className="pp-nc-head">
          <img src={LOGO_SRC} alt="" width={20} height={20} />
          <span className="pp-nc-app">Lacus</span>
          <span className="pp-nc-time">{n.time}</span>
        </div>
        <div className="pp-nc-title">
          {n.dot && <span className="pp-dot pp-blink" />}
          <span>{n.title}</span>
        </div>
        <div className="pp-nc-body">{n.body}</div>
      </div>
    </div>
  );
}

/** A deeper link per phase, into the real site. */
function StepLink({ k }: { k: number }) {
  const from = findPierInLake(LUCERNE, LUZERN);
  const to = findPierInLake(LUCERNE, VITZNAU);
  const link =
    k === 0
      ? { to: searchHref(LUCERNE, from, to), label: `Search ${from?.name ?? 'Luzern'} to ${to?.name ?? 'Vitznau'} for today` }
      : k === 1
        ? { to: pierPagePath(LUZERN), label: `Every boat from ${from?.name ?? 'Luzern'} today` }
        : k === 2
          ? { to: routePagePath(LUZERN, VITZNAU), label: `The ${from?.name ?? 'Luzern'} to ${to?.name ?? 'Vitznau'} route` }
          : { to: pierPagePath(VITZNAU), label: `Every boat from ${to?.name ?? 'Vitznau'} today` };
  return (
    <Link to={link.to} className="pp-steplink">
      {link.label}
      <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
    </Link>
  );
}

function PhaseBar({ active, fill, dark, onPick, playing, onToggle }: { active: number; fill: (k: number) => number; dark: boolean; onPick: (k: number) => void; playing?: boolean; onToggle?: () => void }) {
  return (
    <div className={`pp-bar ${dark ? 'is-dark' : ''}`}>
      {PHASES.map((ph, k) => (
        <button key={ph.label} type="button" className={`pp-pb ${k === active ? 'is-on' : ''}`} aria-pressed={k === active} onClick={() => onPick(k)}>
          <span>{ph.label}</span>
          <span className="pp-trk">
            <span style={{ width: `${Math.round(fill(k) * 100)}%` }} />
          </span>
        </button>
      ))}
      {onToggle && (
        <button type="button" className="pp-ib" onClick={onToggle} aria-label={playing ? 'Pause the phases' : 'Play the phases'}>
          {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
        </button>
      )}
    </div>
  );
}

function ScaledPhone({ m, phase, p, scale }: { m: PhaseModel | undefined; phase: number; p: number; scale: number }) {
  return (
    <div className="pp-phone-box" style={{ width: 300 * scale, height: 620 * scale }}>
      <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0', width: 300, height: 620 }}>
        <Phone m={m} phase={phase} p={p} />
      </div>
    </div>
  );
}

// ---- Desktop: sticky phone, steps scroll past --------------------------------------------------

function BandDesktop({ m, reduce, wide }: { m: PhaseModel | undefined; reduce: boolean; wide: boolean }) {
  const steps = useRef<(HTMLElement | null)[]>([]);
  const band = useRef<HTMLElement>(null);
  const onScreen = useOnScreen(band, 0);
  const [live, setLive] = useState({ k: 0, p: 0 });
  const [fit, setFit] = useState({ scale: 1, noteW: 250 });
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const mid = window.innerHeight / 2;
      let k = 0;
      let p = 0;
      steps.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (r.top <= mid) {
          k = i;
          p = Math.max(0, Math.min(1, (mid - r.top) / r.height));
        }
      });
      setLive((old) => (old.k === k && Math.abs(old.p - p) < 0.002 ? old : { k, p }));
      // The phone fits the window's height and leaves room for a notification on each side.
      const stageW = stageRef.current?.clientWidth ?? 760;
      const scale = Math.max(0.7, Math.min(1, (window.innerHeight - 170) / 640, (stageW - (window.innerWidth >= 1200 ? 2 * 200 + 32 : 0)) / 300));
      const noteW = Math.round(Math.min(250, (stageW - 300 * scale) / 2 - 16));
      setFit((old) => (old.scale === scale && old.noteW === noteW ? old : { scale, noteW }));
    };
    const ask = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    return () => {
      window.removeEventListener('scroll', ask);
      window.removeEventListener('resize', ask);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const { scale } = fit;
  const k = live.k;
  const p = reduce ? SETTLED[k] : live.p;
  const notes = m ? notesOf(m, { k, p }) : [];
  const pick = (i: number) => {
    const el = steps.current[i];
    if (!el) return;
    // The step's middle to the window's middle: its text in view, the phone halfway through it.
    const r = el.getBoundingClientRect();
    const top = r.top + window.scrollY - window.innerHeight / 2 + r.height / 2;
    window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <section ref={band} aria-label="One trip in four phases" className={`pp-band ${DARK[k] ? 'is-dark' : ''} ${onScreen ? '' : 'is-off'}`} style={{ backgroundColor: BAND_BG[k] }}>
      <div className="pp-band-in">
        <div className="pp-steps">
          {PHASES.map((ph, i) => {
            const state = m ? phaseState(m, i, i === k ? p : SETTLED[i]) : null;
            return (
              <article key={ph.label} ref={(el) => void (steps.current[i] = el)} className={`pp-step ${i === k ? 'is-on' : ''}`} aria-current={i === k ? 'step' : undefined}>
                <div className="pp-readout">{state ? state.readout : <span className="pp-skel inline-block h-3 w-64" />}</div>
                <h3 className="pp-step-title">{ph.title}</h3>
                <p className="pp-step-sub">{m ? subOf(m, i) : <span className="pp-skel block h-16 w-full" />}</p>
                {m && <StepLink k={i} />}
                {!wide && (
                  <div className="pp-inline-notes">
                    {notes
                      .filter((n) => n.phase === i)
                      .map((n) => (
                        <NoteCard key={n.title} n={n} className="is-on" />
                      ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
        <div className="pp-stage-col">
          <div className="pp-stage">
            <PhaseBar active={k} dark={DARK[k]} fill={(i) => (i < k ? 1 : i === k ? live.p : 0)} onPick={pick} />
            <div ref={stageRef} className="pp-stage-phone" style={{ height: 640 * scale }}>
              <ScaledPhone m={m} phase={k} p={p} scale={scale} />
              {wide &&
                notes.map((n) => (
                  <NoteCard
                    key={n.title}
                    n={n}
                    className={`pp-float ${n.phase === k ? 'is-on' : ''} ${n.side === 'l' ? 'is-l' : 'is-r'}`}
                    style={{ top: (20 + n.slot * 150) * scale, width: fit.noteW, animationDelay: `${-(n.phase * 2 + n.slot) * 1.3}s` }}
                  />
                ))}
            </div>
            <p className="pp-caption">The Lacus app for iPhone and Android, coming soon. Times: {m ? `${longDate(m.date)}, published timetable.` : 'loading the published timetable.'}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---- Phones: swipeable cards that play by themselves until touched ------------------------------

function BandPhone({ m, reduce }: { m: PhaseModel | undefined; reduce: boolean }) {
  const band = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const slides = useRef<(HTMLElement | null)[]>([]);
  const onScreen = useOnScreen(band, 0.3);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const [playing, setPlaying] = useState(true);
  const [prog, setProg] = useState(0);
  const progRef = useRef(0);
  const run = playing && !reduce && onScreen && Boolean(m);

  const goTo = useCallback(
    (i: number) => {
      const el = slides.current[i];
      const box = scroller.current;
      if (!el || !box) return;
      box.scrollTo({ left: el.offsetLeft - box.offsetLeft - 20, behavior: reduce ? 'auto' : 'smooth' });
    },
    [reduce],
  );

  useEffect(() => {
    if (!run) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(250, now - last);
      last = now;
      let next = progRef.current + dt / PHONE_DUR[activeRef.current];
      if (next >= 1) {
        next = 0;
        goTo((activeRef.current + 1) % PHASES.length);
      }
      progRef.current = next;
      setProg(next);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [run, goTo]);

  const onScroll = () => {
    const box = scroller.current;
    if (!box) return;
    let best = 0;
    let dist = Infinity;
    slides.current.forEach((el, i) => {
      if (!el) return;
      const d = Math.abs(el.offsetLeft - box.offsetLeft - 20 - box.scrollLeft);
      if (d < dist) {
        dist = d;
        best = i;
      }
    });
    if (best !== activeRef.current) {
      activeRef.current = best;
      progRef.current = 0;
      setProg(0);
      setActive(best);
    }
  };

  const stop = () => setPlaying(false);
  const notes = m ? notesOf(m, { k: active, p: run ? prog : SETTLED[active] }) : [];
  const dark = DARK[active];
  return (
    <section ref={band} aria-label="One trip in four phases" className={`pp-band pp-band-phone ${dark ? 'is-dark' : ''} ${onScreen ? '' : 'is-off'}`} style={{ backgroundColor: BAND_BG[active] }}>
      <div className="px-5">
        <PhaseBar
          active={active}
          dark={dark}
          fill={(i) => (i < active ? 1 : i === active ? (reduce || !playing ? 1 : prog) : 0)}
          onPick={(i) => {
            stop();
            goTo(i);
          }}
          playing={run}
          onToggle={reduce ? undefined : () => setPlaying((v) => !v)}
        />
      </div>
      <div ref={scroller} className="pp-cards" onScroll={onScroll} onPointerDown={stop} onWheel={stop} onKeyDown={stop}>
        {PHASES.map((ph, i) => {
          const p = i === active && run ? prog : SETTLED[i];
          const state = m ? phaseState(m, i, p) : null;
          return (
            <article key={ph.label} ref={(el) => void (slides.current[i] = el)} className={`pp-card-slide ${i === active ? 'is-on' : ''}`} aria-label={`${i + 1} of 4: ${ph.label}`}>
              <ScaledPhone m={m} phase={i} p={p} scale={0.8} />
              <div className="pp-readout mt-5">{state ? state.readout : <span className="pp-skel inline-block h-3 w-48" />}</div>
              <h3 className="pp-step-title">{ph.title}</h3>
              <p className="pp-step-sub">{m ? subOf(m, i) : <span className="pp-skel block h-16 w-full" />}</p>
              {m && <StepLink k={i} />}
              <div className="pp-inline-notes">
                {notes
                  .filter((n) => n.phase === i)
                  .map((n) => (
                    <NoteCard key={n.title} n={n} className="is-on" />
                  ))}
              </div>
            </article>
          );
        })}
      </div>
      <p className="pp-caption px-5">The Lacus app for iPhone and Android, coming soon. Times: {m ? `${longDate(m.date)}, published timetable.` : 'loading the published timetable.'}</p>
    </section>
  );
}

// ---- Three days out -------------------------------------------------------------------------------

const SCEN_DUR = 8000;
const durText = (n: number) => (n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}` : `${n} min`);
const kindText = (c: string) => (c === 'FAE' ? 'Car ferry · ' : c === 'BAV' ? 'Paddle steamer · ' : '');

function Scenarios() {
  const { scenarios, loading } = useScenarios();
  const [patience, setPatience] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setPatience(true), 8000);
    return () => window.clearTimeout(id);
  }, []);
  const ready = !loading || patience;
  const reduce = useReducedMotion();
  const box = useRef<HTMLElement>(null);
  const onScreen = useOnScreen(box, 0.2);
  const [si, setSi] = useState(0);
  const [prog, setProg] = useState(0);
  const progRef = useRef(0);
  const [playing, setPlaying] = useState(true);
  const [hover, setHover] = useState(false);
  const list = useMemo(() => (ready ? scenarios : []), [ready, scenarios]);
  const n = list.length;
  const run = playing && !hover && !reduce && onScreen && n > 1;

  useEffect(() => {
    if (!run) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(250, now - last);
      last = now;
      let next = progRef.current + dt / SCEN_DUR;
      if (next >= 1) {
        next = 0;
        setSi((i) => (i + 1) % n);
      }
      progRef.current = next;
      setProg(next);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [run, n]);

  // One clock range for all days, so the ribbon's bars glide from day to day.
  const range = useMemo(() => {
    let lo = 8;
    let hi = 21;
    for (const s of list) {
      lo = Math.min(lo, Math.floor(s.legs[0].dep / 60));
      hi = Math.max(hi, Math.ceil(s.legs[s.legs.length - 1].arr / 60));
    }
    return { lo, hi };
  }, [list]);

  if (ready && !n) return null;
  const S: Scenario | undefined = list[Math.min(si, n - 1)];
  const pc = (minute: number) => Math.max(0, Math.min(100, ((minute - range.lo * 60) / ((range.hi - range.lo) * 60)) * 100));
  const sp = reduce ? 1 : prog;
  const first = S ? S.legs[0].dep : 0;
  const last = S ? S.legs[S.legs.length - 1].arr : 0;
  const head = first + sp * (last - first);
  const hours: number[] = [];
  for (let h = range.lo + (range.lo % 2); h <= range.hi; h += 2) hours.push(h);

  return (
    <section ref={box} aria-label="Three days on the water" className={`pp-scen ${onScreen ? '' : 'is-off'}`}>
      <div className="pp-wrap">
        <div className="pp-eyebrow-lg">Three lakes, three days out</div>
        <Reveal className="pp-disp pp-disp-2">Pick a day. Lacus has the boats.</Reveal>
        <div className="pp-scen-grid">
          <div className="pp-photo">
            {list.map((s, i) => (
              <img key={s.id} src={s.img} alt={s.alt} className={`pp-kb ${i === si ? 'is-on' : ''}`} loading="lazy" />
            ))}
            {S ? (
              <div className="pp-photo-cap">
                <div className="pp-photo-lake">{S.lake}</div>
                <div className="pp-photo-date">{longDate(S.date)}</div>
              </div>
            ) : (
              <div className="pp-skel absolute inset-0" style={{ borderRadius: 16 }} />
            )}
          </div>
          <div onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)}>
            <div role="tablist" aria-label="Example days" className="pp-tabs">
              {S
                ? list.map((s, i) => (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={i === si}
                      className={`pp-tab ${i === si ? 'is-on' : ''}`}
                      onClick={() => {
                        setSi(i);
                        progRef.current = 0;
                        setProg(0);
                        setPlaying(false);
                      }}
                    >
                      <span className="pp-tab-title">{s.tab}</span>
                      <span className="pp-tab-place">{s.place}</span>
                      <span className="pp-tab-trk">
                        <span style={{ width: `${i === si ? Math.round(sp * 100) : 0}%` }} />
                      </span>
                    </button>
                  ))
                : [0, 1, 2].map((i) => <span key={i} className="pp-skel h-14 flex-1" />)}
              {S && n > 1 && !reduce && (
                <button type="button" className="pp-ib pp-ib-light" onClick={() => setPlaying((v) => !v)} aria-label={run ? 'Pause the example days' : 'Play the example days'}>
                  {run ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
                </button>
              )}
            </div>

            {S ? (
              <div role="tabpanel" aria-label={S.tab}>
                <h3 key={S.id} className="pp-scen-title pp-scr-in">
                  {S.title}
                </h3>
                <div className="pp-scen-label">
                  {longDate(S.date)} · published {S.date.slice(0, 4)} timetable
                </div>
                <div aria-hidden="true" className="pp-ribbon">
                  <div className="pp-ribbon-base" />
                  {[0, 1, 2].map((i) => {
                    const L = S.legs[i];
                    const end = pc(S.legs[S.legs.length - 1].arr);
                    return <div key={i} className="pp-seg" style={L ? { left: `${pc(L.dep)}%`, width: `${pc(L.arr) - pc(L.dep)}%`, opacity: 1 } : { left: `${end}%`, width: 0, opacity: 0 }} />;
                  })}
                  <div className="pp-head" style={{ left: `${pc(head)}%` }}>
                    <span>{hhmm(Math.round(head))}</span>
                  </div>
                </div>
                <div aria-hidden="true" className="pp-hours">
                  {hours.map((h) => (
                    <span key={h} style={{ left: `${pc(h * 60)}%` }}>
                      {String(h % 24).padStart(2, '0')}:00
                    </span>
                  ))}
                </div>
                <div className="pp-legs" key={`${S.id}-legs`}>
                  {S.legs.map((L, i) => {
                    const wait = i ? L.dep - S.legs[i - 1].arr : 0;
                    return (
                      <div key={i} className="pp-scr-in" style={{ animationDelay: `${i * 0.08}s` }}>
                        {i > 0 && (
                          <div className="pp-wait">
                            {durText(wait)} in {L.from}
                          </div>
                        )}
                        <div className="pp-leg">
                          <span className="pp-leg-t">{hhmm(L.dep)}</span>
                          <span className="min-w-0">
                            <span className="pp-leg-route">
                              {L.from} → {L.to}
                            </span>
                            <span className="pp-leg-meta">
                              <CategoryGlyph category={L.category} size={15} />
                              {kindText(L.category)}
                              {durText(L.arr - L.dep)}, no change
                            </span>
                          </span>
                          <span className="pp-leg-t pp-leg-arr">{hhmm(L.arr)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="pp-fact">{S.fact}</p>
                <div className="pp-scen-cta">
                  <Link className="pp-gold" to={searchHref(S.lakeId)}>
                    {S.cta}
                    <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
                  </Link>
                  <Link className="pp-textlink" to={guidePathIn(S.lakeId, 'en')}>
                    Read the {S.lake} guide
                  </Link>
                </div>
              </div>
            ) : (
              <div aria-hidden="true">
                <div className="pp-skel mt-10 h-24 w-full" />
                <div className="pp-skel mt-8 h-14 w-full" />
                <div className="pp-skel mt-6 h-48 w-full" />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

// ---- The page ---------------------------------------------------------------------------------------

export default function Proposal() {
  const m = usePhaseModel();
  const reduce = useReducedMotion();
  const desktop = useMedia('(min-width: 960px)');
  const wide = useMedia('(min-width: 1200px)');
  const pierCount = useMemo(() => new Set(LAKE_LIST.flatMap((lake) => getPiers(lake.id).map((p) => p.id))).size, []);
  const model = m ?? undefined;
  const from = m ? m.stops[0] : null;
  const to = m ? m.stops[m.stops.length - 1] : null;

  return (
    <div className="pp-trip-phases">
      <section className="pp-intro">
        <div className="pp-wrap">
          <div className="pp-eyebrow-lg">{m ? `Lake Lucerne · ${longDate(m.date)} · summer timetable` : 'Lake Lucerne · summer timetable'}</div>
          <Reveal className="pp-disp">Your trip, phase by phase.</Reveal>
          <div className="pp-intro-grid">
            <p className="pp-lead">
              {from && to ? (
                <>
                  Follow one real summer trip, the {hhmm(from.dep)} from {from.name} to {to.name}.
                </>
              ) : (
                <>Follow one real summer trip on Lake Lucerne.</>
              )}{' '}
              Lacus is there before you leave, at the pier, on board and after the last boat has gone. Every time below comes from the official timetable.
            </p>
            <div className="pp-intro-cta">
              <Link className="pp-gold" to={searchHref(LUCERNE)}>
                Search trips
                <ArrowRight size={18} strokeWidth={2} aria-hidden="true" />
              </Link>
              <span className="pp-stats">
                {LAKE_LIST.length} lakes · {pierCount} piers
              </span>
            </div>
          </div>
        </div>
      </section>

      {m !== null && (desktop ? <BandDesktop m={model} reduce={reduce} wide={wide} /> : <BandPhone m={model} reduce={reduce} />)}

      <Scenarios />

      <section className="pp-apps">
        <div className="pp-wrap pp-apps-grid">
          <Reveal className="pp-disp pp-disp-3">Every phase, in your pocket.</Reveal>
          <div>
            <p className="pp-apps-text">
              The Lacus apps for iPhone and Android are free and need no account. They follow the same trip from the first search to the last boat, and in the app you can also pick piers on the map and browse each lake’s special cruises.
            </p>
            <StoreBadges tone="dark" />
            <div className="pp-apps-links">
              <Link to={PLANNER_PATH}>Boat trips across Switzerland</Link>
              <Link to={lakesPathIn('en')}>All {LAKE_LIST.length} lakes</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
