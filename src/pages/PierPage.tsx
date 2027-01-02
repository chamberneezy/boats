// A pier's page (owner, 2026-12-18; addresses in src/places.ts): where its boats go and how long that
// takes, the day's boats, and its popular trips, from the same packages as the search. For readers
// who search for a place ("Schiff Weggis"), for search engines and AI answers. Today's boats, or
// the next day with boats, always with the date written out, so a saved copy never says "today"
// about another day. In English, German, French and Italian.
import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { TrackedNavigate } from '../analytics/TrackedNavigate';
import { usePageView } from '../analytics/usePageView';
import { LakeNotices } from '../components/LakeNotices';
import { getDirectory } from '../directory';
import { PierWaterTaxis } from '../components/WaterTaxis';
import { guidePathIn, lakeNameIn, lakesPathIn, stringsFor } from '../i18n/i18n';
import { PLACES_TEXT } from '../i18n/placesText';
import { useUi } from '../i18n/useUi';
import { pierPagePath, pierPlace, pierPlaceBySlug, routePagePath, type PierPlace } from '../places';
import { routePages } from '../guides/guides';
import { searchFromPath } from '../routes';
import { nextPierDay } from '../timetable/placeFacts';
import { connectedStops, type SearchIndex } from '../timetable/search';
import { zurichNow } from '../timetable/zurich';
import { INFO_BODY, INFO_H2, InfoPage } from './InfoPage';
import { clock, dayLabel, PLACE_LINK, PLACE_TABLE, PLACE_TD, PLACE_TH, PlaceCta, stopName, tripLength, useIndexes } from './placeShared';

/** The lakes whose boats really call here (a Three-Lakes pier is on two pier lists): all of them until the packages are in. */
function lakesServing(place: PierPlace, indexes: SearchIndex[] | null): string[] {
  if (!indexes) return place.lakeIds;
  const listOf = (lakeId: string) => getDirectory().lakes.find((lake) => lake.id === lakeId)?.piers;
  const served = new Set(indexes.filter((index) => (index.visitsByStop.get(place.id)?.length ?? 0) > 0).map((index) => listOf(index.pkg.lakeId)));
  const lakes = place.lakeIds.filter((lakeId) => served.has(listOf(lakeId)));
  return lakes.length ? lakes : place.lakeIds;
}

export function PierPage() {
  const { slug } = useParams();
  const { lang, t, locale } = useUi();
  const text = PLACES_TEXT[lang];
  const place = pierPlaceBySlug(slug);
  const loaded = useIndexes(place?.packageLakeIds ?? []);
  const indexes = Array.isArray(loaded) ? loaded : null;
  const today = zurichNow().date;

  const facts = useMemo(() => {
    if (!place || !indexes) return null;
    const day = nextPierDay(indexes, place.id, today);
    if (!day) return { day: null, reachable: [] as string[] };
    const reachable = new Set<string>();
    for (const index of indexes) {
      if (day.date < index.pkg.validFrom || day.date > index.pkg.validUntil) continue;
      for (const stopId of connectedStops(index, day.date, 0).get(place.id) ?? []) reachable.add(stopId);
    }
    return { day, reachable: [...reachable] };
  }, [place, indexes, today]);

  const lakes = place ? lakesServing(place, indexes) : [];
  const lakeNames = lakes.map((lakeId) => lakeNameIn(lakeId, lang));
  const name = place?.name ?? '';
  const intro = place ? `${lakes.length === 1 ? text.pierOnLake(name, lakeNames[0]) : text.pierOnLakes(name, lakeNames)} ${text.pierIntro}` : '';

  usePageView(place ? 'pier' : null, { lake_id: lakes[0], pier_id: place?.id });

  if (!place) return <TrackedNavigate to={lakesPathIn(lang)} reason="unknown_pier" requested="pier" />;

  const day = facts?.day ?? null;
  const direct = new Set(day?.destinations.map((destination) => destination.stopId) ?? []);
  const withChange = (facts?.reachable ?? []).filter((stopId) => !direct.has(stopId) && pierPlace(stopId));
  const routes = routePages().filter((route) => route.from === place.id);
  const firstLake = lakes[0];
  const station = indexes?.flatMap((index) => index.pkg.stops).find((stop) => stop.id === place.id);
  const json = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BoatTerminal',
    name,
    ...(place.fullName ? { alternateName: place.fullName } : {}),
    ...(station ? { geo: { '@type': 'GeoCoordinates', latitude: station.lat, longitude: station.lon } } : {}),
  }).replace(/<\//g, '<\\/');

  return (
    <InfoPage
      eyebrow={lakeNames.join(' · ')}
      title={text.pierHeading(name)}
      intro={intro}
      pageTitle={text.pierPageTitle(name)}
      description={text.pierDescription(name, lakeNames.join(', '))}
    >
      <PlaceCta title={stringsFor(lang).planYourTrip} text={stringsFor(lang).planYourTripText} to={searchFromPath(firstLake, place.id, lang)} label={text.searchFrom(name)} link={{ cta_id: 'search_trips_from_pier', ui_location: 'pier', lake_id: firstLake, from_pier_id: place.id }} />

      {(place.fullName || place.hasMultiplePiers) && (
        <p className={`${INFO_BODY} mt-6 text-stone-grey`}>
          {place.fullName && text.officialName(place.fullName)} {place.hasMultiplePiers && text.severalPiers}
        </p>
      )}

      {lakes.map((lakeId) => (
        <LakeNotices key={lakeId} lakeId={lakeId} date={day?.date} className="mt-4" uiLocation="pier" />
      ))}

      {loaded === null && <p className={`${INFO_BODY} mt-8 text-stone-grey`}>{t.loading}</p>}
      {loaded === 'failed' && <p className={`${INFO_BODY} mt-8 text-stone-grey`}>{t.departuresUnavailable}</p>}
      {indexes && !day && <p className={`${INFO_BODY} mt-8`}>{text.noBoatsInTimetable(name)}</p>}

      {day && (
        <>
          <h2 className={INFO_H2}>{text.dayHeading(dayLabel(day.date, locale))}</h2>
          <p className={`${INFO_BODY} mt-4`}>
            {day.date !== today && `${text.noBoatsToday(name)} ${text.nextBoatsOn(dayLabel(day.date, locale))} `}
            {text.daySummary(day.departures.length, name, clock(day.departures[0].departureSec), clock(day.departures[day.departures.length - 1].departureSec))}{' '}
            {direct.size > 0 && text.goesTo(direct.size, direct.size + withChange.length)}
          </p>

          <h2 className={INFO_H2}>{text.whereHeading}</h2>
          <p className={`${INFO_BODY} mt-4`}>{text.whereText(dayLabel(day.date, locale))}</p>
          <div className="mt-4 overflow-hidden rounded-[14px] bg-surface-card shadow-card">
            <table className={PLACE_TABLE}>
              <thead>
                <tr>
                  <th className={PLACE_TH}>{text.pierColumn}</th>
                  <th className={`${PLACE_TH} text-end`}>{text.fastest}</th>
                  <th className={`${PLACE_TH} text-end`}>{text.boats}</th>
                </tr>
              </thead>
              <tbody>
                {day.destinations.map((destination) => (
                  <tr key={destination.stopId} className="last:[&>td]:border-0">
                    <td className={`${PLACE_TD} font-display font-medium`}>
                      {pierPlace(destination.stopId) ? (
                        <Link to={pierPagePath(destination.stopId, lang)} className="text-deep-lake no-underline hover:text-alpine-sky">
                          {stopName(indexes!, destination.stopId)}
                        </Link>
                      ) : (
                        stopName(indexes!, destination.stopId)
                      )}
                    </td>
                    <td className={`${PLACE_TD} whitespace-nowrap text-end tabular-nums`}>{tripLength(destination.fastestSec, lang)}</td>
                    <td className={`${PLACE_TD} text-end tabular-nums`}>{destination.boats}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {withChange.length > 0 && (
            <>
              <h2 className={INFO_H2}>{text.withChangeHeading}</h2>
              <p className={`${INFO_BODY} mt-4`}>{text.withChangeText}</p>
              <p className={`${INFO_BODY} mt-3`}>
                {withChange
                  .map((stopId) => ({ stopId, label: stopName(indexes!, stopId) }))
                  .sort((a, b) => a.label.localeCompare(b.label, locale))
                  .map(({ stopId, label }, i) => (
                    <span key={stopId}>
                      {i > 0 && ' · '}
                      <Link to={pierPagePath(stopId, lang)} className={PLACE_LINK}>
                        {label}
                      </Link>
                    </span>
                  ))}
              </p>
            </>
          )}
        </>
      )}

      {routes.length > 0 && (
        <>
          <h2 className={INFO_H2}>{text.popularFrom(name)}</h2>
          <ul className={`${INFO_BODY} mt-4 flex list-none flex-col gap-2 p-0`}>
            {routes.map((route) => (
              <li key={route.to}>
                <Link to={routePagePath(route.from, route.to, lang)} className={PLACE_LINK}>
                  {text.routeHeading(name, pierPlace(route.to)?.name ?? route.to)} ›
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {day && (
        <>
          <h2 className={INFO_H2}>{text.departuresHeading(dayLabel(day.date, locale))}</h2>
          <div className="mt-4 overflow-hidden rounded-[14px] bg-surface-card shadow-card">
            <table className={PLACE_TABLE}>
              <thead>
                <tr>
                  <th className={PLACE_TH}>{text.departure}</th>
                  <th className={PLACE_TH}>{text.towards}</th>
                  {place.hasMultiplePiers && <th className={`${PLACE_TH} text-end`}>{text.pierColumn}</th>}
                </tr>
              </thead>
              <tbody>
                {day.departures.map((departure) => (
                  <tr key={`${departure.departureSec}-${departure.tripId}`} className="last:[&>td]:border-0">
                    <td className={`${PLACE_TD} w-24 font-display font-medium tabular-nums`}>{clock(departure.departureSec)}</td>
                    <td className={PLACE_TD}>{stopName(indexes!, departure.destinationStopId)}</td>
                    {place.hasMultiplePiers && <td className={`${PLACE_TD} text-end tabular-nums`}>{departure.platform ?? ''}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <PierWaterTaxis lakeIds={lakes} pierId={place.id} date={day?.date ?? today} className="mt-8" />

      <p className={`${INFO_BODY} mt-8 text-[14px] leading-[21px] text-stone-grey md:text-[14px] md:leading-[21px]`}>{text.timesNote}</p>

      <p className={`${INFO_BODY} mt-6`}>
        {text.lakeGuides}
        {t.colon}{' '}
        {lakes.map((lakeId, i) => (
          <span key={lakeId}>
            {i > 0 && ' · '}
            <Link to={guidePathIn(lakeId, lang)} className={PLACE_LINK}>
              {lakeNameIn(lakeId, lang)}
            </Link>
          </span>
        ))}
      </p>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
    </InfoPage>
  );
}
