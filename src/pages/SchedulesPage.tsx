import { Fragment, useEffect, useState } from 'react';
import { loadUpcomingDepartures, type UpcomingDeparture } from '../connections';
import { usePageView } from '../analytics/usePageView';
import { SAMPLE_SCHEDULES } from '../data/sampleSchedules';
import { lakeNameIn, toArrow } from '../i18n/i18n';
import { useUi } from '../i18n/useUi';
import { getHubPier, pierLabel } from '../piers';
import { useDocumentTitle } from '../useDocumentTitle';
import { useMetaDescription } from '../useMetaDescription';
import { formatTime, relativeDayLabel } from '../utils';
import { zurichNow, zurichParts } from '../timetable/zurich';

// Enough upcoming departures that every destination served from the pier turns up at least once.
const FETCH_COUNT = 60;

const ROW = 'flex items-center gap-3 border-b border-hairline px-4 py-3.5 last:border-b-0';
const TIME = 'w-14 font-display text-lg font-semibold tabular-nums text-deep-lake';

// One row per end destination, showing its next departure, in time order.
function nextPerDestination(departures: UpcomingDeparture[]): UpcomingDeparture[] {
  const next = new Map<string, UpcomingDeparture>();
  for (const departure of departures) {
    const destination = pierLabel({ name: departure.destination });
    if (!next.has(destination)) next.set(destination, departure);
  }
  return [...next.values()].sort((a, b) => a.timestamp - b.timestamp);
}

function HubDepartures({ lakeId, pier }: { lakeId: string; pier: ReturnType<typeof getHubPier> }) {
  const { lang, t, locale } = useUi();
  const [departures, setDepartures] = useState<UpcomingDeparture[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!pier) {
      setFailed(true);
      return;
    }
    let cancelled = false;
    loadUpcomingDepartures(pier, FETCH_COUNT, lakeId)
      .then((found) => !cancelled && setDepartures(nextPerDestination(found)))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [lakeId, pier]);

  if (failed) {
    return <li className="px-4 py-3.5 font-body text-[13px] text-stone-grey">{t.departuresUnavailable}</li>;
  }
  if (!departures) {
    return (
      <>
        <li className={ROW}>
          <div className="skel h-6 w-full" />
        </li>
        <li className={ROW}>
          <div className="skel h-6 w-full" />
        </li>
      </>
    );
  }
  if (departures.length === 0) {
    return <li className="px-4 py-3.5 font-body text-[13px] text-stone-grey">{t.noDepartures}</li>;
  }

  // Departures on more than one day are grouped under "Today", "Tomorrow" or the date (owner,
  // 2026-12-29), never a date beside each destination; only a list that is all today has no heading.
  const today = zurichNow().date;
  const dateOf = (departure: UpcomingDeparture) => zurichParts(departure.timestamp).date;
  const manyDays = departures.some((departure) => dateOf(departure) !== today);
  return (
    <>
      {departures.map((departure, index) => {
        const date = dateOf(departure);
        const startsDay = manyDays && (index === 0 || dateOf(departures[index - 1]) !== date);
        return (
          <Fragment key={`${departure.timestamp}-${departure.destination}`}>
            {startsDay && (
              <li className="border-b border-hairline bg-surface-sunken/60 px-4 py-2 font-body text-xs font-medium text-alpine-sky">
                {relativeDayLabel(date, today, locale)}
              </li>
            )}
            <li className={ROW}>
              <span className={TIME}>{formatTime(departure.timestamp)}</span>
              <span className="flex-1 font-body text-[13px] text-deep-lake">{toArrow(lang)} {pierLabel({ name: departure.destination })}</span>
            </li>
          </Fragment>
        );
      })}
    </>
  );
}

export function SchedulesPage() {
  const { lang, t } = useUi();
  useDocumentTitle(t.timetablesPageTitle);
  usePageView('timetables');
  useMetaDescription(t.timetablesDescription);

  return (
    <main className="mx-auto max-w-[1440px] px-5 pb-16 pt-5 md:px-16 md:pt-14">
      <div className="max-w-[760px]">
        <h1 className="m-0 font-display text-[28px] font-medium md:text-[32px] leading-tight text-deep-lake">{t.timetablesHeading}</h1>
        <p className="m-0 mt-2 font-body text-sm text-stone-grey">{t.timetablesIntro}</p>
      </div>

      <div className="mt-4 rounded-[14px] border border-dashed border-alpine-sky/40 bg-surface-sunken px-4 py-3 font-body text-xs text-stone-grey md:mt-6 md:max-w-[760px] md:text-[13px]">
        {t.timetablesNote}
        {SAMPLE_SCHEDULES.some(({ lake }) => !lake.active) &&
          ' Departures for lakes we don’t cover yet are sample data for illustration, not real timetables.'}
      </div>

      <div className="mt-[18px] grid grid-cols-1 gap-[18px] md:mt-8 md:grid-cols-2 md:gap-8">
        {SAMPLE_SCHEDULES.map(({ lake, departures }) => (
          <section key={lake.id}>
            <h2 className="m-0 mb-2 font-display text-base font-semibold text-deep-lake">{lakeNameIn(lake.id, lang)}</h2>
            <ul className="m-0 list-none overflow-hidden rounded-[14px] bg-surface-card p-0 shadow-card">
              {lake.active ? (
                <HubDepartures lakeId={lake.id} pier={getHubPier(lake.id)} />
              ) : (
                departures.map((departure) => (
                  <li key={departure.time} className={ROW}>
                    <span className={TIME}>{departure.time}</span>
                    <span className="flex-1 font-body text-[13px] text-deep-lake">{toArrow(lang)} {departure.destination}</span>
                  </li>
                ))
              )}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
