import { useEffect, useState } from 'react';
import { loadUpcomingDepartures, type UpcomingDeparture } from '../connections';
import { SAMPLE_SCHEDULES } from '../data/sampleSchedules';
import { lakeNameIn } from '../i18n/i18n';
import { useUi } from '../i18n/useUi';
import { getHubPier, pierLabel } from '../piers';
import { useDocumentTitle } from '../useDocumentTitle';
import { useDocumentLang } from '../useDocumentLang';
import { useMetaDescription } from '../useMetaDescription';
import { formatShortDate, formatTime, isSameDay } from '../utils';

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
  const { t, locale } = useUi();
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

  const nowSeconds = Date.now() / 1000;
  return (
    <>
      {departures.map((departure) => (
        <li key={`${departure.timestamp}-${departure.destination}`} className={ROW}>
          <span className={TIME}>{formatTime(departure.timestamp)}</span>
          <span className="flex-1 font-body text-[13px] text-deep-lake">→ {pierLabel({ name: departure.destination })}</span>
          {!isSameDay(departure.timestamp, nowSeconds) && (
            <span className="font-body text-xs text-stone-grey">
              {formatShortDate(new Date(departure.timestamp * 1000).toLocaleDateString('sv-SE'), locale)}
            </span>
          )}
        </li>
      ))}
    </>
  );
}

export function SchedulesPage() {
  const { lang, t } = useUi();
  useDocumentTitle(t.timetablesPageTitle);
  useMetaDescription(t.timetablesDescription);
  useDocumentLang(lang);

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
                    <span className="flex-1 font-body text-[13px] text-deep-lake">→ {departure.destination}</span>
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
