import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { Button } from '../components/Button';
import { SearchLayout } from '../components/SearchLayout';
import { TripDetails } from '../components/TripDetails';
import { searchConnections } from '../connections';
import { lakeIdFromSlug, lakeNameIn } from '../i18n/i18n';
import { useUi } from '../i18n/useUi';
import { findActiveLake } from '../lakes';
import { findPier, parseTripQuery, searchPath, type TripQuery } from '../routes';
import type { BoatConnection } from '../types';
import { useDocumentTitle } from '../useDocumentTitle';
import { timestampToDateTimeParts } from '../utils';
import { GetTheApp } from '../components/GetTheApp';
import { departureDayBucketOf, exactTripTime } from '../analytics/events';
import { exactTripOf } from '../analytics/searchEvents';
import { TrackedNavigate } from '../analytics/TrackedNavigate';
import { usePageView } from '../analytics/usePageView';

type LoadState = { status: 'loading' } | { status: 'ready'; entry: BoatConnection } | { status: 'missing' };

function departureOf(entry: BoatConnection): number | null {
  return entry.boatSections[0]?.departure.departureTimestamp ?? null;
}

// A sailing opened from the results list arrives with its data in the navigation state, so
// it appears instantly. Opened from a shared link or after a reload, it is fetched again
// and matched by its departure time.
function initialState(trip: TripQuery | null, navigationState: unknown): LoadState {
  const entry = (navigationState as { entry?: BoatConnection } | null)?.entry;
  if (trip && entry && departureOf(entry) === trip.dep) return { status: 'ready', entry };
  return { status: 'loading' };
}

export function TripPage() {
  const { lang, t } = useUi();
  const lakeId = lakeIdFromSlug(useParams().lake, lang);
  const lake = findActiveLake(lakeId);
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const trip = parseTripQuery(params, lakeId ?? '');

  const [state, setState] = useState<LoadState>(() => initialState(trip, location.state));

  const from = trip && findPier(trip.from);
  const to = trip && findPier(trip.to);
  useDocumentTitle(from && to ? t.routeTitle(from.name, to.name) : t.tripPageTitle);

  const dep = trip?.dep;
  useEffect(() => {
    if (!from || !to || dep === undefined) return;
    if (state.status === 'ready' && departureOf(state.entry) === dep) return;
    let cancelled = false;
    // Search from one minute before departure so the sailing is the first result.
    const { date, time } = timestampToDateTimeParts(dep - 60);
    searchConnections(from, to, date, time, lakeId)
      .then((found) => {
        if (cancelled) return;
        const entry = found.find((candidate) => departureOf(candidate) === dep);
        setState(entry ? { status: 'ready', entry } : { status: 'missing' });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'missing' });
      });
    return () => {
      cancelled = true;
    };
    // `state` is deliberately not a dependency: this only reacts to the URL changing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from?.id, to?.id, dep]);

  // Analytics: one view once the trip resolves (found or missing), or after 3 s still loading.
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    setWaited(false);
    const handle = window.setTimeout(() => setWaited(true), 3000);
    return () => window.clearTimeout(handle);
  }, [dep]);
  const tripStatus = state.status === 'ready' ? 'found' : state.status === 'missing' ? 'missing' : waited ? 'pending' : null;
  usePageView(
    lake && trip && from && to && tripStatus ? 'trip' : null,
    {
      lake_id: lake?.id,
      from_pier_id: trip?.from,
      to_pier_id: trip?.to,
      departure_day_bucket: trip ? departureDayBucketOf(trip.dep, Date.now() / 1000) : undefined,
      ...(trip ? (state.status === 'ready' ? exactTripOf(state.entry, trip.dep) : exactTripTime(trip.dep)) : {}),
      trip_status: tripStatus ?? undefined,
    },
    ['from', 'to', 'dep'],
  );

  if (!lake || !trip || !from || !to) return <TrackedNavigate to="/" reason={lake ? 'invalid_trip' : 'unknown_lake'} requested="trip" />;

  const backToSearch = () => {
    // Coming from the results list, go back through history so the list is restored as it was.
    if (location.key !== 'default') {
      navigate(-1);
      return;
    }
    const { date, time } = timestampToDateTimeParts(trip.dep - 60);
    navigate(searchPath(lake.id, { from: trip.from, to: trip.to, date, time }, lang));
  };

  return (
    <SearchLayout lakeId={lake.id} lakeName={lakeNameIn(lake.id, lang)} showMapOnPhone={false}>
      {state.status === 'ready' && <TripDetails entry={state.entry} lakeId={lake.id} onBack={backToSearch} />}
      {state.status === 'ready' && <GetTheApp className="mt-6 max-w-[460px] md:max-w-[780px]" uiLocation="trip" />}

      {state.status === 'loading' && (
        <div className="max-w-[460px] rounded-[14px] bg-surface-card p-6 shadow-card md:max-w-[780px] md:rounded-[16px] md:p-10" aria-busy="true">
          <div className="skel mb-5 h-4 w-[60%]" />
          <div className="skel mb-5 h-10 w-full" />
          <div className="skel h-24 w-full" />
        </div>
      )}

      {state.status === 'missing' && (
        <div className="flex max-w-[320px] flex-col items-start gap-2 py-4">
          <div className="font-display text-lg font-medium leading-6 text-deep-lake">{t.tripNotFound}</div>
          <div className="font-body text-base text-stone-grey">{t.tripGone}</div>
          <Button variant="secondary" size="sm" onClick={backToSearch}>
            {t.backToSearch}
          </Button>
        </div>
      )}
    </SearchLayout>
  );
}
