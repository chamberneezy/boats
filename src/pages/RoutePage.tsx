// A route's page (owner, 2026-12-18; addresses in src/places.ts): one trip between two piers, how
// long it takes, how many boats run and every trip of the day (today's, or the next day with trips,
// its date written out), from the same packages and search as the search page. The pre-render saves
// the lake guides' popular trips, both ways; any other pair of piers on one lake still opens.
import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { TrackedNavigate } from '../analytics/TrackedNavigate';
import { usePageView } from '../analytics/usePageView';
import { LakeNotices } from '../components/LakeNotices';
import { WaterTaxis } from '../components/WaterTaxis';
import { commaIn, guidePathIn, lakeNameIn, lakesPathIn, stringsFor } from '../i18n/i18n';
import { PLACES_TEXT } from '../i18n/placesText';
import { useUi } from '../i18n/useUi';
import { parseRouteSlug, pierPagePath, routePagePath } from '../places';
import { routePages } from '../guides/guides';
import { searchPath } from '../routes';
import { nextRouteDay, usualDuration } from '../timetable/placeFacts';
import { zurichNow } from '../timetable/zurich';
import { INFO_BODY, INFO_H2, InfoPage } from './InfoPage';
import { clock, dayLabel, PLACE_LINK, PLACE_TABLE, PLACE_TD, PLACE_TH, PlaceCta, stopName, tripLength, useIndexes } from './placeShared';

export function RoutePage() {
  const { slug } = useParams();
  const { lang, t, locale } = useUi();
  const text = PLACES_TEXT[lang];
  const route = parseRouteSlug(slug, lang);
  const from = route?.from;
  const to = route?.to;
  // A popular trip belongs to the guide that lists it; another pair to the first lake both piers are on.
  const lakeId = (route && routePages().find((page) => page.from === from!.id && page.to === to!.id)?.lakeId) ?? route?.lakeId ?? '';
  // Every package serving both piers (Lake Biel's and Lake Neuchâtel's boats both call at the Three-Lakes piers).
  const packageLakeIds = from && to ? from.packageLakeIds.filter((id) => to.lakeIds.includes(id)) : [];
  const loaded = useIndexes(packageLakeIds);
  const indexes = Array.isArray(loaded) ? loaded : null;
  const today = zurichNow().date;
  const found = useMemo(() => (from && to && indexes ? nextRouteDay(indexes, from.id, to.id, today) : null), [from, to, indexes, today]);

  usePageView(route && from && to ? 'route' : null, { lake_id: lakeId || undefined, from_pier_id: from?.id, to_pier_id: to?.id });

  if (!route || !from || !to) return <TrackedNavigate to={lakesPathIn(lang)} reason="unknown_route" requested="route" />;

  const lake = lakeNameIn(lakeId, lang);
  const trips = found?.trips ?? [];
  const direct = trips.filter((trip) => trip.transfers === 0).length;
  const fastest = trips.length ? Math.min(...trips.map((trip) => trip.arrivalSec - trip.departureSec)) : 0;
  const reverseHasPage = routePages().some((page) => page.from === to.id && page.to === from.id);
  const searchTo = found
    ? searchPath(lakeId, { from: from.id, to: to.id, date: found.date, time: clock(trips[0].departureSec) }, lang)
    : searchPath(lakeId, undefined, lang);

  return (
    <InfoPage
      eyebrow={lake}
      title={text.routeHeading(from.name, to.name)}
      intro={text.routeDescription(from.name, to.name, lake)}
      pageTitle={text.routePageTitle(from.name, to.name)}
      description={text.routeDescription(from.name, to.name, lake)}
    >
      <PlaceCta title={stringsFor(lang).planYourTrip} text={stringsFor(lang).planYourTripText} to={searchTo} label={text.searchThisTrip} link={{ cta_id: 'search_this_trip', ui_location: 'route', lake_id: lakeId || undefined, from_pier_id: from.id, to_pier_id: to.id }} />

      <LakeNotices lakeId={lakeId} date={found?.date} className="mt-4" uiLocation="route" />

      {loaded === null && <p className={`${INFO_BODY} mt-8 text-stone-grey`}>{t.loading}</p>}
      {loaded === 'failed' && <p className={`${INFO_BODY} mt-8 text-stone-grey`}>{t.departuresUnavailable}</p>}
      {indexes && !found && <p className={`${INFO_BODY} mt-8`}>{text.noTripsInTimetable}</p>}

      {found && (
        <>
          <h2 className={INFO_H2}>{text.tripsHeading(dayLabel(found.date, locale))}</h2>
          <p className={`${INFO_BODY} mt-4`}>
            {found.date !== today && `${text.noTripsToday} ${text.nextTripsOn(dayLabel(found.date, locale))} `}
            {text.routeSummary(trips.length, clock(trips[0].departureSec), clock(trips[trips.length - 1].departureSec))}{' '}
            {text.routeTakes(tripLength(usualDuration(trips), lang), tripLength(fastest, lang))}{' '}
            {direct === 0 ? text.routeNoDirect : direct < trips.length ? text.routeSomeDirect(direct) : ''}
          </p>
          <div className="mt-4 overflow-hidden rounded-[14px] bg-surface-card shadow-card">
            <table className={PLACE_TABLE}>
              <thead>
                <tr>
                  <th className={PLACE_TH}>{text.departure}</th>
                  <th className={PLACE_TH}>{text.arrival}</th>
                  <th className={`${PLACE_TH} text-end`}>{text.duration}</th>
                  <th className={PLACE_TH}>{text.changes}</th>
                </tr>
              </thead>
              <tbody>
                {trips.map((trip) => (
                  <tr key={trip.legs.map((leg) => `${leg.tripId}@${leg.departureSec}`).join('|')} className="last:[&>td]:border-0">
                    <td className={`${PLACE_TD} font-display font-medium tabular-nums`}>{clock(trip.departureSec)}</td>
                    <td className={`${PLACE_TD} tabular-nums`}>{clock(trip.arrivalSec)}</td>
                    <td className={`${PLACE_TD} whitespace-nowrap text-end tabular-nums`}>{tripLength(trip.arrivalSec - trip.departureSec, lang)}</td>
                    <td className={`${PLACE_TD} text-stone-grey`}>
                      {trip.transfers === 0
                        ? text.direct
                        : `${t.changes(trip.transfers)}${commaIn(lang)}${text.via(trip.legs.slice(1).map((leg) => stopName(indexes!, leg.fromStopId)).join(', '))}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="mt-8">
        <WaterTaxis lakeId={lakeId} from={from.id} to={to.id} date={found?.date ?? today} />
      </div>

      <p className={`${INFO_BODY} mt-8 text-[14px] leading-[21px] text-stone-grey md:text-[14px] md:leading-[21px]`}>{text.timesNote}</p>

      <ul className={`${INFO_BODY} mt-6 flex list-none flex-col gap-2 p-0`}>
        {reverseHasPage && (
          <li>
            <Link to={routePagePath(to.id, from.id, lang)} className={PLACE_LINK}>
              {text.returnTrip(to.name, from.name)} ›
            </Link>
          </li>
        )}
        {[from, to].map((place) => (
          <li key={place.id}>
            <Link to={pierPagePath(place.id, lang)} className={PLACE_LINK}>
              {text.boatsFrom(place.name)} ›
            </Link>
          </li>
        ))}
        <li>
          <Link to={guidePathIn(lakeId, lang)} className={PLACE_LINK}>
            {stringsFor(lang).readGuideIn(lake)}
          </Link>
        </li>
      </ul>
    </InfoPage>
  );
}

