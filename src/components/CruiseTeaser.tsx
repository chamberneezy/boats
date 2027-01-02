import { useEffect, useRef, useState } from 'react';
import { cruiseThemeOf, type CruiseCard, useLakeCruises } from '../home/cruises';
import { CRUISE_THEMES, departureDayBucketAt, type CruiseTheme } from '../analytics/events';
import { track, viewAttrs } from '../analytics/track';
import { useUi } from '../i18n/useUi';
import { dataLangOf, type UiLang } from '../i18n/i18n';
import type { UiStrings } from '../i18n/ui';
import { useInterval, useOnScreen, useReducedMotion } from '../home/hooks';
import { StoreBadges } from './StoreBadges';
import { Photo } from './Photo';

const SECONDS_EACH = 6;

// A cruise in the page's language: the operator's title in it (or our reviewed translation, which
// every published cruise carries), the day and the price written that language's way.
function shown(card: CruiseCard, lang: UiLang, t: UiStrings, locale: string) {
  const day = new Date(`${card.date}T12:00:00Z`)
    .toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    .replace(',', '');
  return {
    title: card.titles[dataLangOf(lang) ?? 'en'] ?? card.title,
    day,
    price: card.priceValue ? t.priceFrom(card.priceValue.currency, card.priceValue.amount) : t.priceWithOperator,
  };
}

// Under the search: the lake's next special cruises, as the operators published them, each with a
// photo of what it is (a full-moon boat, a raclette boat, New Year's Eve). The large picture moves
// on to the next cruise every few seconds until one is picked. Cruises are an app feature: date,
// title and price only here (no times, no booking), and the way to the apps.
// A lake with no upcoming cruise in our data shows nothing.
// `compact` (a lake guide's narrow side column): no row of small cruise tiles; the dashes pick.
// Analytics: a cruise tab picked (`select_content`, cruise). A cruise has no id, so no content_id.
function trackCruise(lakeId: string, card: CruiseCard, position: number) {
  const theme = cruiseThemeOf(card.titles.en ?? card.title);
  track('select_content', {
    content_type: 'cruise',
    lake_id: lakeId,
    cruise_theme: (CRUISE_THEMES as readonly string[]).includes(theme) ? (theme as CruiseTheme) : 'none',
    departure_day_bucket: departureDayBucketAt(card.date, Date.now() / 1000),
    result_position: position,
    ui_location: 'cruise_teaser',
  });
}

export function CruiseTeaser({ lakeId, lakeName, compact = false }: { lakeId: string; lakeName: string; compact?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const { lang, t, locale } = useUi();
  const set = useLakeCruises(lakeId, lakeName);
  const reduce = useReducedMotion();
  const onScreen = useOnScreen(ref);
  const [tick, setTick] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    setTick(0);
    setPicked(null);
  }, [lakeId]);
  const items = set?.items ?? [];
  const playing = onScreen && !reduce && picked === null && items.length > 1;
  useInterval(() => setTick((t) => t + 1), SECONDS_EACH * 1000, playing);
  const current = items.length ? (picked ?? tick % items.length) : 0;

  // On phones the row of cruises scrolls sideways: bring the one on show into view, smoothly.
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = row.current;
    const tile = strip?.children[current] as HTMLElement | undefined;
    if (!strip || !tile || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollTo({ left: tile.offsetLeft - strip.offsetLeft - 12, behavior: reduce ? 'auto' : 'smooth' });
  }, [current, reduce]);

  if (!set) return null;
  const cruise = shown(items[current], lang, t, locale);

  return (
    <aside ref={ref} className="mt-8 overflow-hidden rounded-[14px] bg-deep-lake text-chalk shadow-card md:rounded-[16px]" {...viewAttrs({ content_type: 'cruise', lake_id: lakeId, ui_location: 'cruise_teaser' })}>
      <div className="relative h-[220px] overflow-hidden md:h-[280px]">
        {items.map((item, i) => (
          <Photo
            key={item.key}
            sizes="(min-width: 768px) 720px, 100vw"
            src={item.img}
            alt=""
            loading="lazy"
            className={`absolute inset-0 h-full w-full object-cover object-[50%_22%] transition-opacity duration-700 ${i === current ? 'cruise-drift opacity-100' : 'opacity-0'}`}
          />
        ))}
        {/* A scrim, so the title reads on any photo. */}
        <div className="absolute inset-0 bg-deep-lake/30" />
        <div className="absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-deep-lake/90 to-transparent" />
        <div key={items[current].key} className="cruise-rise absolute inset-x-0 bottom-0 p-5 md:p-7" style={{ textShadow: '0 1px 12px rgba(10,28,38,0.55)' }}>
          <span className="inline-block rounded-[8px] border border-chalk/30 bg-chalk/15 px-2.5 py-0.5 font-display text-xs font-medium leading-5 text-chalk backdrop-blur-sm [text-shadow:none]">{t.inTheApp}</span>
          <div className="mt-2 font-display text-[26px] font-semibold leading-8 md:text-[32px] md:leading-10">{cruise.title}</div>
          <div className="mt-1 font-body text-[15px] leading-6 text-chalk/90">
            {cruise.day} · {cruise.price}
            {items[current].soldOut ? ` · ${t.soldOut}` : ''}
          </div>
        </div>
      </div>

      {!compact && items.length > 1 && (
        <div ref={row} className="flex gap-2 overflow-x-auto p-3 [scrollbar-width:none] md:grid md:grid-cols-4 md:p-4">
          {items.map((item, i) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                trackCruise(lakeId, item, i + 1);
                setPicked(i);
              }}
              aria-pressed={i === current}
              className={`flex w-[200px] shrink-0 items-center gap-2.5 rounded-[12px] p-2 text-start transition-colors md:w-auto ${i === current ? 'bg-chalk/12' : 'hover:bg-chalk/6'}`}
            >
              <Photo sizes="44px" src={item.img} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-[8px] object-cover" />
              <span className="min-w-0">
                <span className="block font-body text-xs leading-4 text-chalk/70">{shown(item, lang, t, locale).day}</span>
                <span className="line-clamp-2 font-display text-sm font-medium leading-[18px]">{shown(item, lang, t, locale).title}</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {/* One short dash per cruise; the one on show is longer and fills up while it is on. */}
      {items.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 px-5 md:px-6">
          {items.map((item, i) => (
            <button key={item.key} type="button" onClick={() => setPicked(i)} aria-label={t.showCruise(shown(item, lang, t, locale).title)} className="flex h-3 cursor-pointer items-center border-0 bg-transparent p-0">
              <span className={`relative block h-[2px] overflow-hidden rounded-full bg-chalk/25 transition-[width] duration-500 ${i === current ? 'w-6' : 'w-2.5'}`}>
                {i === current && (
                  <span key={`${current}-${tick}-${playing}`} className={`absolute inset-0 origin-left rounded-full bg-chalk ${playing ? 'cruise-progress' : ''}`} style={{ animationDuration: `${SECONDS_EACH}s` }} />
                )}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4 md:px-6">
        <div className="font-body text-sm leading-5 text-chalk/85">
          {set.total > items.length ? t.allCruisesInApp(set.total, lakeName) : t.openInApp}
        </div>
        <StoreBadges tone="dark" />
      </div>
    </aside>
  );
}
