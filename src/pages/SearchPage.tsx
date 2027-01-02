import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { Button } from '../components/Button';
import { CruiseTeaser } from '../components/CruiseTeaser';
import { DepartureCard } from '../components/DepartureCard';
import { LakeNotices } from '../components/LakeNotices';
import { SearchForm } from '../components/SearchForm';
import { SearchLayout } from '../components/SearchLayout';
import { WaterTaxis } from '../components/WaterTaxis';
import { loadLaterConnections, searchConnections, TIMEOUT_ERROR_MESSAGE } from '../connections';
import { lakeIdFromSlug, lakeNameIn, routeText } from '../i18n/i18n';
import { useUi } from '../i18n/useUi';
import { findActiveLake } from '../lakes';
import { findPier, parseOriginPreset, parseSearchQuery, searchPath, tripPath, type SearchQuery } from '../routes';
import type { BoatConnection, PierOption } from '../types';
import { useDocumentTitle } from '../useDocumentTitle';
import { useMetaDescription } from '../useMetaDescription';
import { formatDayLabel, formatShortDate, isSameDay, nowTimeString, timestampToDateTimeParts, todayDateString } from '../utils';
import { GetTheApp } from '../components/GetTheApp';
import { departureDayBucketAt } from '../analytics/events';
import { arrivalIntent, trackLoadMore, trackSearch, trackTripOpened, type SearchIntent } from '../analytics/searchEvents';
import { TrackedNavigate } from '../analytics/TrackedNavigate';
import { viewAttrs } from '../analytics/track';
import { usePageView } from '../analytics/usePageView';

const EMPTY_PIER: PierOption = { id: '', name: '' };
// What went wrong, said in the page's language: the timetable did not answer in time, or anything else.
type SearchError = 'timeout' | 'generic';
const errorOf = (err: unknown): SearchError => (err instanceof Error && err.message === TIMEOUT_ERROR_MESSAGE ? 'timeout' : 'generic');
// Section labels on the results: Kanit, sentence case, in Deep Lake so they read at a glance.
const EYEBROW = 'font-display text-[15px] font-medium leading-5 text-deep-lake';

// Results already loaded this visit, so going back from a trip page shows the list at once
// instead of waiting on the network again.
const resultsMemory = new Map<string, BoatConnection[]>();
const queryKey = (q: SearchQuery) => `${q.from}|${q.to}|${q.date}|${q.time}`;

// The label under the route names the day of the first boat, which is not the searched day
// when the search runs late in the evening and the next boat is tomorrow morning.
function firstDepartureDate(entry: BoatConnection, fallbackDate: string): string {
  const timestamp = entry.connection.from.departureTimestamp;
  return timestamp === null ? fallbackDate : timestampToDateTimeParts(timestamp).date;
}

function nextDepartureTime(entry: BoatConnection): string {
  const timestamp = entry.connection.from.departureTimestamp;
  return timestamp === null ? '' : timestampToDateTimeParts(timestamp).time;
}

function SkeletonCard() {
  return (
    <div className="rounded-[14px] bg-surface-card p-5 shadow-card md:rounded-[16px] md:p-7">
      <div className="skel mb-4 h-4 w-[55%]" />
      <div className="flex items-center justify-between">
        <div className="skel h-8 w-[30%]" />
        <div className="skel h-8 w-[30%]" />
      </div>
    </div>
  );
}

export function SearchPage() {
  const { lang, t, locale } = useUi();
  const lakeId = lakeIdFromSlug(useParams().lake, lang);
  const lake = findActiveLake(lakeId);
  const lakeName = lake ? lakeNameIn(lake.id, lang) : '';
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  // Analytics: what started the next search (the form, the summary's swap); none = the address itself.
  const pendingIntent = useRef<SearchIntent | null>(null);

  const query = parseSearchQuery(params, lakeId ?? '');
  const currentKey = query ? queryKey(query) : null;
  // Opened from a pier alone (the menu's search): that pier is the origin and the destination list
  // opens on what sails from it.
  const presetFrom = query ? null : parseOriginPreset(params, lakeId ?? '');

  const [origin, setOrigin] = useState<PierOption>(() => findPier(query?.from ?? presetFrom) || EMPTY_PIER);
  const [destination, setDestination] = useState<PierOption>(() => (query && findPier(query.to)) || EMPTY_PIER);
  const [date, setDate] = useState<string>(query?.date ?? todayDateString());
  const [time, setTime] = useState<string>(query?.time ?? nowTimeString());
  const [results, setResults] = useState<BoatConnection[]>(() => (currentKey ? resultsMemory.get(currentKey) ?? [] : []));
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<SearchError | null>(null);
  const [isCollapsed, setIsCollapsed] = useState(() => Boolean(currentKey && resultsMemory.has(currentKey)));
  const [searchedKey, setSearchedKey] = useState<string | null>(() =>
    currentKey && resultsMemory.has(currentKey) ? currentKey : null,
  );
  const latestRequest = useRef(0);

  useDocumentTitle(query ? t.routeTitle(findPier(query.from)?.name ?? '', findPier(query.to)?.name ?? '') : t.searchPageTitle(lakeName || t.lake));
  useMetaDescription(!query && lake ? t.searchDescription(lakeName) : null);

  const runSearch = useCallback(async (q: SearchQuery, intent: SearchIntent) => {
    const requestId = ++latestRequest.current;
    const from = findPier(q.from);
    const to = findPier(q.to);
    if (!from || !to) return;
    setError(null);
    setIsLoading(true);
    const done = { lakeId: lakeId ?? '', from: q.from, to: q.to, date: q.date, intent };
    try {
      const found = await searchConnections(from, to, q.date, q.time, lakeId);
      if (requestId !== latestRequest.current) return;
      resultsMemory.set(queryKey(q), found);
      setResults(found);
      setSearchedKey(queryKey(q));
      setIsCollapsed(true);
      pendingIntent.current = null;
      trackSearch({ ...done, results: found });
    } catch (err) {
      if (requestId !== latestRequest.current) return;
      setResults([]);
      setSearchedKey(null);
      setError(errorOf(err));
      pendingIntent.current = null;
      trackSearch({ ...done, error: errorOf(err) });
    } finally {
      if (requestId === latestRequest.current) setIsLoading(false);
    }
  }, [lakeId]);

  // The URL is the source of truth: whenever it changes (new search, back, forward, a
  // shared link) the form and results follow it.
  useEffect(() => {
    if (!query) {
      latestRequest.current++;
      setOrigin(findPier(presetFrom) ?? EMPTY_PIER);
      setDestination(EMPTY_PIER);
      setDate(todayDateString());
      setTime(nowTimeString());
      setResults([]);
      setSearchedKey(null);
      setIsCollapsed(false);
      setIsLoading(false);
      setError(null);
      return;
    }
    setOrigin(findPier(query.from) ?? EMPTY_PIER);
    setDestination(findPier(query.to) ?? EMPTY_PIER);
    setDate(query.date);
    setTime(query.time);
    const remembered = resultsMemory.get(queryKey(query));
    if (remembered) {
      latestRequest.current++;
      setResults(remembered);
      setSearchedKey(queryKey(query));
      setIsCollapsed(true);
      setIsLoading(false);
      setError(null);
      return;
    }
    void runSearch(query, pendingIntent.current ?? arrivalIntent(location.state, location.key));
    // Re-run only when the URL's search changes, not on every render of `query`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentKey, presetFrom, runSearch]);

  usePageView(
    lake ? (query ? 'results' : 'search') : null,
    {
      lake_id: lake?.id,
      from_pier_id: query?.from,
      to_pier_id: query?.to,
      departure_day_bucket: query ? departureDayBucketAt(query.date, Date.now() / 1000) : undefined,
      noticeDate: query?.date,
    },
    ['from', 'to', 'date', 'time'],
  );

  if (!lake) return <TrackedNavigate to="/" reason="unknown_lake" requested={query ? 'results' : 'search'} />;

  function handleSearch(pair?: { origin: PierOption; destination: PierOption }, method?: 'auto' | 'swap') {
    const next: SearchQuery = { from: (pair?.origin ?? origin).id, to: (pair?.destination ?? destination).id, date, time };
    const refresh = queryKey(next) === currentKey;
    const intent: SearchIntent = { method: refresh ? 'refresh' : (method ?? (pair ? 'auto' : 'button')), uiLocation: 'search_form', at: performance.now() };
    if (refresh) {
      // Same search as the one in the URL: treat it as a refresh.
      resultsMemory.delete(queryKey(next));
      void runSearch(next, intent);
    } else {
      pendingIntent.current = intent;
      navigate(searchPath(lake!.id, next, lang));
    }
  }

  async function handleLoadLater() {
    const lastDeparture = results[results.length - 1]?.connection.from.departureTimestamp;
    if (!query || lastDeparture === null || lastDeparture === undefined) return;
    setIsLoadingMore(true);
    setError(null);
    try {
      const { date: nextDate, time: nextTime } = timestampToDateTimeParts(lastDeparture + 60);
      trackLoadMore(lake!.id, query.from, query.to, results.length);
      const more = await loadLaterConnections(findPier(query.from)!, findPier(query.to)!, nextDate, nextTime, lakeId);
      const combined = [...results, ...more];
      resultsMemory.set(queryKey(query), combined);
      setResults(combined);
    } catch (err) {
      setError(errorOf(err));
    } finally {
      setIsLoadingMore(false);
    }
  }

  // Reverse the searched trip (same date and time) by changing the URL; the page follows it.
  function handleSwapSearch() {
    pendingIntent.current = { method: 'swap', uiLocation: 'search_summary', at: performance.now() };
    navigate(searchPath(lake!.id, { from: destination.id, to: origin.id, date, time }, lang));
  }

  function handleReset() {
    navigate(searchPath(lake!.id, undefined, lang));
  }

  function openTrip(entry: BoatConnection, position: number) {
    const departure = entry.boatSections[0].departure.departureTimestamp;
    if (!query || departure === null) return;
    trackTripOpened(lake!.id, query.from, query.to, entry, position);
    navigate(tripPath(lake!.id, { from: query.from, to: query.to, dep: departure }, lang), { state: { entry } });
  }

  const hasSearched = searchedKey !== null || Boolean(error);
  const [nextDeparture, ...laterDepartures] = results;
  const showEmpty = Boolean(query) && hasSearched && !isLoading && !error && results.length === 0;
  const searchedQuery = query && searchedKey === queryKey(query) ? query : null;
  // Water taxis (no timetable): after the third trip, or first when no boat runs on the day searched.
  const taxisFirst = Boolean(searchedQuery && nextDeparture && firstDepartureDate(nextDeparture, searchedQuery.date) !== searchedQuery.date);
  const taxiPlacement = showEmpty ? 'results_empty' : taxisFirst ? 'results_first' : 'results_inline';
  const taxis = searchedQuery && <WaterTaxis lakeId={lake.id} from={searchedQuery.from} to={searchedQuery.to} date={searchedQuery.date} uiLocation={taxiPlacement} />;
  const TAXIS_AFTER = 2; // later trips shown before the taxi card (plus the next departure = 3)

  return (
    <SearchLayout lakeId={lake.id} lakeName={lakeName} showMapOnPhone={!hasSearched} onLakeChange={(id) => navigate(searchPath(id, undefined, lang))}>
      <SearchForm
        lakeId={lake.id}
        origin={origin}
        destination={destination}
        date={date}
        time={time}
        onOriginChange={setOrigin}
        onDestinationChange={setDestination}
        onDateChange={setDate}
        onTimeChange={setTime}
        onSearch={handleSearch}
        isLoading={isLoading}
        collapsed={isCollapsed}
        onExpand={() => setIsCollapsed(false)}
        onSwapSearch={handleSwapSearch}
        openDestinationFor={presetFrom}
      />

      {/* What is off from normal on this lake on the day searched (low water, a pier not served). */}
      <LakeNotices lakeId={lake.id} date={query?.date ?? date} className="mt-4" uiLocation={query ? 'results' : 'search'} />

      <section className="mt-8 flex flex-col gap-4" aria-live="polite">
        {error && (
          <div className="rounded-[14px] border border-status-delayed/40 bg-surface-card px-5 py-4 font-body text-sm text-deep-lake">
            {error === 'timeout' ? t.errorTimeout : t.errorGeneric}
          </div>
        )}

        {isLoading && results.length === 0 && (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        )}

        {showEmpty && (
          <div className="flex max-w-[320px] flex-col items-start gap-2 py-4">
            <div className="font-display text-lg font-medium leading-6 text-deep-lake">{t.noTripsTitle}</div>
            <div className="font-body text-base text-stone-grey">{t.noTripsText}</div>
            <Button variant="secondary" size="sm" onClick={handleReset}>
              {t.resetSearch}
            </Button>
          </div>
        )}

        {showEmpty && taxis}

        {searchedQuery && nextDeparture && (
          <>
            <div>
              <div className="font-display text-xl font-medium leading-tight text-deep-lake">
                {routeText(findPier(searchedQuery.from)?.name ?? '', findPier(searchedQuery.to)?.name ?? '', lang)}
              </div>
              <div className="mt-1 font-display text-sm font-medium leading-5 text-alpine-sky">
                {formatShortDate(firstDepartureDate(nextDeparture, searchedQuery.date), locale)}
              </div>
            </div>

            {/* After the day's last boat: say so before the taxis and tomorrow's trips. */}
            {taxisFirst && (
              <p className="m-0 font-body text-base text-deep-lake">
                {searchedQuery.date === todayDateString() ? t.noMoreBoatsToday : t.noMoreBoatsOn(formatShortDate(searchedQuery.date, locale))}{' '}
                {t.nextOneLeaves(formatShortDate(firstDepartureDate(nextDeparture, searchedQuery.date), locale), nextDepartureTime(nextDeparture))}
              </p>
            )}
            {taxisFirst && taxis}

            <div className={EYEBROW}>{t.nextDeparture}</div>
            <DepartureCard
              entry={nextDeparture}
              variant="hero"
              onOpen={() => openTrip(nextDeparture, 1)}
              attrs={viewAttrs({ content_type: 'trip', content_id: `${searchedQuery.from}-${searchedQuery.to}`, lake_id: lake.id, ui_location: 'results', result_position: 1 })}
            />

            {laterDepartures.length > 0 && (
              <>
                <div className={`${EYEBROW} mt-2`}>{t.laterTrips}</div>
                <div className="flex flex-col gap-3 md:gap-4">
                  {laterDepartures.map((entry, idx) => {
                    const timestamp = entry.connection.from.departureTimestamp;
                    const previous = results[idx].connection.from.departureTimestamp;
                    const startsNewDay = timestamp !== null && previous !== null && !isSameDay(timestamp, previous);
                    return (
                      <div key={`${timestamp}-${idx}`} className="flex flex-col gap-3">
                        {startsNewDay && <div className={EYEBROW}>{formatDayLabel(timestamp, locale)}</div>}
                        <DepartureCard
                          entry={entry}
                          variant="list"
                          onOpen={() => openTrip(entry, idx + 2)}
                          attrs={viewAttrs({ content_type: 'trip', content_id: `${searchedQuery.from}-${searchedQuery.to}`, lake_id: lake.id, ui_location: 'results', result_position: idx + 2 })}
                        />
                        {!taxisFirst && idx === TAXIS_AFTER - 1 && taxis}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {!taxisFirst && laterDepartures.length < TAXIS_AFTER && taxis}

            <div>
              <Button variant="secondary" onClick={handleLoadLater} disabled={isLoadingMore || isLoading}>
                {isLoadingMore ? t.loading : t.showMoreTrips}
              </Button>
            </div>
          </>
        )}
      </section>

      {hasSearched && !isLoading && <GetTheApp className="mt-6" uiLocation="results" />}

      <CruiseTeaser lakeId={lake.id} lakeName={lakeName} />
    </SearchLayout>
  );
}
