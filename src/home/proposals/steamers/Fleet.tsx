// "Characters.": the paddle steamers of the vessel catalog on a time line by year. Step through them,
// swipe on a phone, or let them pass by. The photo is the boat's lake, never a picture of the boat.
import { useRef, useState } from 'react';
import { guidePathIn } from '../../../i18n/i18n';
import { FIRST_YEAR, LAST_YEAR, STEAMERS, inWords, capitalised } from './data';
import { useActive, useLoop, useReducedMotion, useReveal } from './hooks';

const BASE = import.meta.env.BASE_URL;
const PHOTOS: Record<string, [file: string, caption: string][]> = {
  'lake-lucerne': [
    ['lakes/lake-lucerne.jpg', 'Lake Lucerne'],
    ['home/lake-lucerne-evening.jpg', 'Lake Lucerne, evening'],
    ['home/lake-lucerne-day.jpg', 'Lake Lucerne'],
    ['lakes/lake-lucerne-dark.jpg', 'Lake Lucerne, evening'],
  ],
  'lake-zurich': [
    ['lakes/lake-zurich.jpg', 'Lake Zurich'],
    ['lakes/lake-zurich-dark.jpg', 'Lake Zurich, evening'],
  ],
  'lake-geneva': [
    ['lakes/lake-geneva.jpg', 'Lake Geneva'],
    ['lakes/lake-geneva-dark.jpg', 'Lake Geneva, evening'],
  ],
};
const SECONDS = 7;

const startDecade = Math.floor(FIRST_YEAR / 10) * 10;
const endDecade = Math.ceil((LAST_YEAR + 1) / 10) * 10;
const pos = (year: number) => 4 + ((year - startDecade) / (endDecade - startDecade)) * 92;

const photoFor = (() => {
  const seen: Record<string, number> = {};
  return STEAMERS.map((s) => {
    const list = PHOTOS[s.lakeId] ?? [[`lakes/${s.lakeId}.jpg`, s.lakeName]];
    const i = seen[s.lakeId] ?? 0;
    seen[s.lakeId] = i + 1;
    return list[i % list.length];
  });
})();

const rows = (() => {
  const count: Record<number, number> = {};
  return STEAMERS.map((s) => {
    const row = count[s.year] ?? 0;
    count[s.year] = row + 1;
    return row;
  });
})();

export function Fleet() {
  const reduce = useReducedMotion();
  const [ref, active] = useActive<HTMLDivElement>();
  const [headRef, headIn] = useReveal<HTMLHeadingElement>();
  const [sel, setSel] = useState(0);
  const [auto, setAuto] = useState(true);
  const [t, setT] = useState(0);
  const n = STEAMERS.length;
  const autoOn = auto && !reduce;

  useLoop(autoOn && active, (dt) => {
    const next = t + dt / SECONDS;
    if (next >= 1) {
      setSel((s) => (s + 1) % n);
      setT(0);
    } else setT(next);
  });

  const pick = (i: number) => {
    setSel(((i % n) + n) % n);
    setAuto(false);
    setT(0);
  };

  const drag = useRef<{ x: number; y: number } | null>(null);
  if (!n) return null;
  const current = STEAMERS[sel];

  return (
    <section className="pp-steamers-sec bg-surface-page" aria-labelledby="pp-steamers-fleet">
      <div className="pp-steamers-wrap">
        <div className="pp-steamers-ey text-[#3D6F80]">03 · The fleet</div>
        <h2 id="pp-steamers-fleet" ref={headRef} className={`pp-steamers-k pp-steamers-giant pp-steamers-slide m-0 mt-4 font-semibold ${headIn ? 'is-in' : ''}`}>
          Characters.
        </h2>
        <p className="pp-steamers-k pp-steamers-lead mt-7 max-w-[880px] font-medium">
          {capitalised(inWords(n))} paddle steamers, from {FIRST_YEAR} to {LAST_YEAR}, still in their operators’ fleets. Step through them, or let them pass by.
        </p>

        <div ref={ref}>
          <div className="pp-steamers-axis relative mt-16 h-[118px]">
            <div className="pp-steamers-ship absolute top-0" style={{ left: `${pos(current.year)}%` }} aria-hidden="true">
              <svg width="58" height="30" viewBox="0 0 58 30">
                <path d="M3 20h52l-5 8H9z" fill="#16384A" />
                <rect x="14" y="12" width="28" height="8" rx="1" fill="#16384A" />
                <rect x="25" y="2" width="6" height="11" fill="#16384A" />
                <path d="M19 20a10 10 0 0 1 20 0" fill="#EDF3F4" stroke="#16384A" strokeWidth="2.5" />
              </svg>
            </div>
            <div className="absolute inset-x-0 top-[54px] h-[2px] bg-alpine-sky/45" />
            {STEAMERS.map((s, i) => (
              <button
                key={s.id}
                type="button"
                className="pp-steamers-mk"
                style={{ left: `${pos(s.year)}%`, top: 46 + rows[i] * 24 }}
                aria-pressed={i === sel}
                aria-label={`${s.year}, ${s.name}, ${s.lakeName}`}
                onClick={() => pick(i)}
              />
            ))}
            {Array.from({ length: (endDecade - startDecade) / 10 + 1 }, (_, i) => startDecade + i * 10).map((y) => (
              <span key={y} className="pp-steamers-k absolute top-[96px] -translate-x-1/2 text-[14px] text-[#3D6F80]" style={{ left: `${pos(y)}%` }}>
                {y}
              </span>
            ))}
          </div>

          <div
            className="pp-steamers-cards mt-6 grid md:mt-9"
            onPointerDown={(e) => (drag.current = { x: e.clientX, y: e.clientY })}
            onPointerUp={(e) => {
              const d = drag.current;
              drag.current = null;
              if (!d) return;
              const dx = e.clientX - d.x;
              if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - d.y)) pick(sel + (dx < 0 ? 1 : -1));
            }}
            onPointerCancel={() => (drag.current = null)}
          >
            {STEAMERS.map((s, i) => {
              const on = i === sel;
              const [file, caption] = photoFor[i];
              return (
                <article
                  key={s.id}
                  aria-hidden={!on}
                  inert={!on}
                  className={`pp-steamers-card ${on ? 'is-on' : i < sel ? 'is-before' : 'is-after'}`}
                >
                  <div className="pp-steamers-ph relative">
                    <img src={`${BASE}${file}`} alt={`${caption}. A photo of the lake, not of the boat.`} loading="lazy" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
                    <span className="absolute bottom-4 left-4 rounded-[8px] bg-deep-lake/80 px-2.5 py-1 text-[13px] text-chalk">Photo: {caption}</span>
                  </div>
                  <div className="flex flex-col px-6 pb-7 pt-7 md:px-12 md:pb-10 md:pt-11">
                    <div className="pp-steamers-k text-[84px] font-semibold leading-[.85] tracking-[-0.03em] text-alpine-sky md:text-[120px]">{s.year}</div>
                    <h3 className="pp-steamers-k m-0 mt-5 text-[36px] font-semibold leading-[1.05] md:text-[48px]">{s.name}</h3>
                    <div className="mt-3.5 flex flex-wrap gap-2">
                      <span className="pp-steamers-chip">{s.lakeName}</span>
                      <span className="pp-steamers-chip">{s.operator}</span>
                      <span className="pp-steamers-chip pp-steamers-chip-line">Named in Lacus</span>
                    </div>
                    <p className="mt-5 text-[19px] leading-[1.6] md:text-[21px]">
                      {s.yearText}. {s.facts.join(' ')}
                    </p>
                    <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 pt-5">
                      <p className="m-0 text-[14px] text-[#3D6F80]">Source: {s.operatorPage}</p>
                      <a className="pp-steamers-link" href={guidePathIn(s.lakeId, 'en')} tabIndex={on ? 0 : -1}>
                        {s.lakeName} guide
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3.5">
            <button type="button" className="pp-steamers-ghost pp-steamers-ghost-light" onClick={() => pick(sel - 1)} aria-label="Previous steamer">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <button type="button" className="pp-steamers-ghost pp-steamers-ghost-light" onClick={() => pick(sel + 1)} aria-label="Next steamer">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
            <span className="pp-steamers-k text-[17px] font-medium" aria-live="polite">
              {String(sel + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
              <span className="sr-only">: {current.name}</span>
            </span>
            <div className="h-[3px] min-w-[80px] flex-1 overflow-hidden rounded-[2px] bg-alpine-sky/25" aria-hidden="true">
              <div className="h-full bg-deep-lake" style={{ width: `${(autoOn ? t : 0) * 100}%` }} />
            </div>
            {!reduce && (
              <button
                type="button"
                className="pp-steamers-ghost pp-steamers-ghost-light"
                onClick={() => {
                  setAuto((a) => !a);
                  setT(0);
                }}
              >
                {auto ? 'Pause' : 'Play'}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
