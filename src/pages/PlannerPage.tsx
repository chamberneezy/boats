// The planner page (/boat-trips-switzerland, /de/schifffahrten-schweiz ...; owner 2026-12-26): every
// popular trip of the twelve lake guides side by side, filtered by season and time on the water, each
// opening its route page (the day's boats) and each lake its guide and search. For travellers choosing
// a lake, and for search engines and AI answers. The figures are the guides' own (src/planner.ts).
// The filters live in the address (?season=winter&length=short), so a filtered list can be shared;
// the pre-rendered copy is the unfiltered list for the season of the deploy day.
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { LAKE_GUIDES } from '../guides/guides';
import { guidePathIn, lakeNameIn, LOCALES, minutesIn, routeText, stringsFor, type UiLang } from '../i18n/i18n';
import { PLANNER_TEXT } from '../i18n/plannerText';
import { useUi } from '../i18n/useUi';
import { LAKES } from '../lakes';
import { routePagePath } from '../places';
import { plannerMatches, plannerTrips, seasonOf, type PlannerTrip, type Season, type TripLength } from '../planner';
import { searchPath } from '../routes';
import { zurichNow } from '../timetable/zurich';
import { INFO_BODY, InfoPage } from './InfoPage';
import { PLACE_LINK, PLACE_TABLE, PLACE_TD, PLACE_TH } from './placeShared';
import { pairId } from '../analytics/events';
import { track } from '../analytics/track';
import { usePageView } from '../analytics/usePageView';

// The two days the guides' tables were counted on (see each guide's "Popular trips").
const SUMMER_DAY = '2026-07-15';
const WINTER_DAY = '2026-11-18';
const LENGTHS: TripLength[] = ['any', 'short', 'medium', 'long'];

const longDate = (date: string, lang: UiLang) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Zurich' });

/** A row of choices; the chosen one dark, as the site's other pickers. */
function Choices<T extends string>({ label, options, value, onChange }: { label: string; options: [T, string][]; value: T; onChange: (value: T) => void }) {
  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="mb-2 p-0 font-display text-[14px] font-medium text-stone-grey">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([key, text]) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === value}
            onClick={() => onChange(key)}
            className={`cursor-pointer rounded-[10px] border px-3.5 py-2 font-display text-[14px] font-medium transition-colors md:text-[15px] ${
              key === value ? 'border-deep-lake bg-deep-lake text-chalk' : 'border-hairline bg-surface-card text-deep-lake hover:bg-surface-sunken'
            }`}
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function PlannerPage() {
  const { lang } = useUi();
  const t = PLANNER_TEXT[lang];
  const guide = stringsFor(lang);
  const [params, setParams] = useSearchParams();
  const season: Season = params.get('season') === 'summer' || params.get('season') === 'winter' ? (params.get('season') as Season) : seasonOf(Number(zurichNow().date.slice(5, 7)));
  const length: TripLength = LENGTHS.includes(params.get('length') as TripLength) ? (params.get('length') as TripLength) : 'any';
  const set = (key: string, value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set(key, value);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );

  const trips = useMemo(() => plannerTrips(LAKE_GUIDES.filter((g) => g.lang === 'en')), []);
  const matches = plannerMatches(trips, season, length);
  usePageView('planner');
  // Analytics: a filter changed (the page stays the same view), with the number of trips it leaves.
  const choose = (key: 'season' | 'length', value: Season | TripLength) => {
    if (value === (key === 'season' ? season : length)) return;
    const left = plannerMatches(trips, key === 'season' ? (value as Season) : season, key === 'length' ? (value as TripLength) : length).length;
    track('select_filter', { filter_name: key, filter_value: value, filtered_route_count: left });
    set(key, value);
  };
  const byLake = LAKES.map((lake) => [lake.id, matches.filter((trip) => trip.lakeId === lake.id)] as [string, PlannerTrip[]]).filter(([, list]) => list.length);

  return (
    <InfoPage eyebrow={t.navPlanner} title={t.heading} intro={t.intro} pageTitle={t.title} description={t.description}>
      <div className="mt-8 flex flex-col gap-5 md:mt-12 md:flex-row md:gap-10">
        <Choices<Season> label={t.when} options={[['summer', t.summer], ['winter', t.winter]]} value={season} onChange={(value) => choose('season', value)} />
        <Choices<TripLength>
          label={t.length}
          options={LENGTHS.map((key) => [key, t[key]])}
          value={length}
          onChange={(value) => choose('length', value)}
        />
      </div>

      <p className="m-0 mt-6 font-display text-[15px] font-medium text-alpine-sky" aria-live="polite">
        {matches.length ? t.count(matches.length, byLake.length) : t.noMatch}
      </p>

      {byLake.map(([lakeId, list]) => {
        const name = lakeNameIn(lakeId, lang);
        const guidePage = LAKE_GUIDES.some((g) => g.lakeId === lakeId && g.lang === lang) ? guidePathIn(lakeId, lang) : guidePathIn(lakeId, 'en');
        return (
          <section key={lakeId} className="mt-10 md:mt-12">
            <h2 className="m-0 font-display text-[22px] font-semibold leading-[28px] text-deep-lake md:text-[26px] md:leading-[32px]">{name}</h2>
            <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 font-body text-[15px]">
              <Link to={guidePage} className={PLACE_LINK} onClick={() => track('select_link', { cta_id: 'planner_guide', ui_location: 'planner', lake_id: lakeId })}>
                {guide.readGuide}
              </Link>
              <Link
                to={searchPath(lakeId, undefined, lang)}
                state={{ ui_location: 'planner' }}
                className={PLACE_LINK}
                onClick={() => track('select_link', { cta_id: 'planner_search', ui_location: 'planner', lake_id: lakeId })}
              >
                {t.searchLake}
              </Link>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className={PLACE_TABLE}>
                <thead>
                  <tr>
                    <th className={PLACE_TH}>{t.trip}</th>
                    <th className={PLACE_TH}>{t.fastest}</th>
                    <th className={PLACE_TH}>{t.boatsPerDay}</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((trip, index) => {
                    const count = season === 'summer' ? trip.summer : trip.winter;
                    return (
                      <tr key={`${trip.fromId}>${trip.toId}`}>
                        <td className={PLACE_TD}>
                          <Link
                            to={routePagePath(trip.fromId, trip.toId, lang)}
                            className={PLACE_LINK}
                            onClick={() =>
                              track('select_content', {
                                content_type: 'route',
                                content_id: pairId(trip.fromId, trip.toId),
                                lake_id: lakeId,
                                from_pier_id: trip.fromId,
                                to_pier_id: trip.toId,
                                result_position: index + 1,
                                ui_location: 'planner',
                              })
                            }
                          >
                            {routeText(trip.fromName, trip.toName, lang)}
                          </Link>
                        </td>
                        <td className={`${PLACE_TD} whitespace-nowrap tabular-nums`}>{minutesIn(trip.fastest, lang)}</td>
                        <td className={`${PLACE_TD} tabular-nums`}>{season === 'winter' && trip.winterSundaysOnly ? t.sundays(count) : count}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      <p className={`${INFO_BODY} mt-10 text-[15px] text-stone-grey md:text-[15px]`}>{t.note(longDate(SUMMER_DAY, lang), longDate(WINTER_DAY, lang))}</p>
    </InfoPage>
  );
}
