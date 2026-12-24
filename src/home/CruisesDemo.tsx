// "Special cruises · in the app": upcoming cruises lake by lake, moving to the next lake every few
// seconds until one is picked. The cards are not links: cruises are opened and booked in the apps.
import { useRef, useState } from 'react';
import type { CruiseCard, CruiseSet } from './cruises';
import { dur } from './data';
import { type HomeText, useHomeText } from './homeText';
import { dataLangOf, lakeNameIn, type Lang, type UiLang } from '../i18n/i18n';
import type { UiStrings } from '../i18n/ui';
import { useInterval, useIsMobile, useOnScreen, useReducedMotion } from './hooks';
import { AppCard, Availability, StepRail, type Step } from './parts';

const TICKS_PER_LAKE = 3; // of 1.5 s each

// A cruise card in the page's language: the operator's title in it (or the reviewed translation
// every published cruise carries), the day, the route and the price written that language's way.
function shown(card: CruiseCard, lakeId: string, lang: Lang, ui: UiLang, h: HomeText, t: UiStrings, locale: string) {
  const route = card.roundTrip ? h.roundTripFrom(card.fromName) : h.fromEndsAt(card.fromName, card.toName);
  const length = dur(card.minutes, ui);
  return {
    day: new Date(`${card.date}T12:00:00Z`).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', ''),
    title: card.titles[dataLangOf(ui) ?? 'en'] ?? card.title,
    summary: length ? `${route} · ${length}` : route,
    price: card.priceValue ? t.priceFrom(card.priceValue.currency, card.priceValue.amount) : t.priceWithOperator,
    lake: lakeNameIn(lakeId, lang),
  };
}

export function CruisesDemo({ sets }: { sets: CruiseSet[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const mobile = useIsMobile();
  const reduce = useReducedMotion();
  const { lang, ui, h, t, locale } = useHomeText();
  const [tick, setTick] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const playing = useOnScreen(ref) && !reduce && picked === null && sets.length > 1;
  useInterval(() => setTick((t) => t + 1), 1500, playing);

  const pickedIndex = sets.findIndex((set) => set.lakeId === picked);
  const current = pickedIndex >= 0 ? pickedIndex : sets.length ? Math.floor(tick / TICKS_PER_LAKE) % sets.length : 0;

  const steps: Step[] = sets.map((set, i) => ({
    label: lakeNameIn(set.lakeId, lang),
    value: h.cruiseCount(set.items.length),
    state: i === current ? 'done' : 'todo',
    onPick: () => setPicked(set.lakeId),
  }));

  const heading = (
    <div className="hm-head">
      <span className="hm-eyebrow">{h.cruisesEyebrow}</span>
      <h2 className="hm-h2">{h.cruisesTitle}</h2>
      {!mobile && <p className="hm-p">{h.cruisesText}</p>}
    </div>
  );

  const cards = (
    <div className="hm-sets">
      {sets.map((set, i) => {
        const on = i === current;
        return (
          <div key={set.lakeId} className="hm-set" style={{ opacity: on ? 1 : 0, transform: `translateY(${on ? 0 : 12}px)`, pointerEvents: on ? 'auto' : 'none' }} aria-hidden={!on}>
            {set.items.map((card) => {
              const cruise = { ...card, ...shown(card, set.lakeId, lang, ui, h, t, locale) };
              return (
              <div key={cruise.key} className="hm-card hm-cruise">
                <div className="hm-cruise-img">
                  <img src={cruise.img} alt="" loading="lazy" />
                </div>
                <div className="hm-cruise-body">
                  <span className="hm-cruise-meta">
                    {cruise.day} · {cruise.lake}
                  </span>
                  <span className="hm-cruise-title">{cruise.title}</span>
                  <span className="hm-cruise-sum">{cruise.summary}</span>
                  <div className="hm-cruise-foot">
                    <span style={{ color: cruise.soldOut ? 'var(--color-stone-grey)' : 'var(--color-deep-lake)' }}>{cruise.price}</span>
                    <Availability soldOut={cruise.soldOut} labels={{ soldOut: t.soldOut, available: h.available }} />
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );

  const app = (
    <AppCard title={h.cruisesAppTitle}>
      {mobile ? h.cruisesAppText : h.cruisesAppTextLong}
    </AppCard>
  );

  if (mobile) {
    return (
      <div id="how-cruises" className="hm-demo hm-demo--last" ref={ref}>
        <div className="hm-pad">{heading}</div>
        <div className="hm-chips">
          {sets.map((set, i) => (
            <button
              key={set.lakeId}
              type="button"
              className="hm-chip"
              onClick={() => setPicked(set.lakeId)}
              aria-pressed={i === current}
              style={
                i === current
                  ? { background: 'var(--color-chalk)', color: 'var(--color-deep-lake)' }
                  : { background: 'rgba(242,240,233,0.1)', color: 'var(--color-alpine-sky)' }
              }
            >
              {lakeNameIn(set.lakeId, lang)}
            </button>
          ))}
        </div>
        {cards}
        <div className="hm-pad">{app}</div>
      </div>
    );
  }

  return (
    <div id="how-cruises" className="hm-demo hm-demo--left hm-demo--last" ref={ref}>
      <div className="hm-col">
        {heading}
        <StepRail steps={steps} />
        {app}
      </div>
      {cards}
    </div>
  );
}
