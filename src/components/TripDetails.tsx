import { useSyncExternalStore } from 'react';
import { Back, Notice, OpenExternal } from '../icons/lacus';
import { minutesIn } from '../i18n/i18n';
import { useUi } from '../i18n/useUi';
import { hasMultiplePiers, pierLabel } from '../piers';
import { shopTicketUrl } from '../shopLink';
import type { BoatConnection, Section, StopTime, Vessel } from '../types';
import { formatTime, timestampToDateTimeParts } from '../utils';
import { getVesselsVersion, resolveVesselForJourney, subscribeVessels } from '../utils/vesselResolver';
import { Button } from './Button';
import { trackTicketShop } from '../analytics/searchEvents';
import { linkAttrs } from '../analytics/track';
import { TripLegend } from './TripLegend';
import { AmenityIcon, CategoryIcon, categoryInfo } from './CategoryPill';
import { ConnectionSummary } from './ConnectionSummary';
import { PierBadge } from './PierBadge';
import { StatusBadge } from './StatusBadge';

function stopTimestamp(stop: StopTime): number | null {
  return stop.arrivalTimestamp ?? stop.departureTimestamp;
}

// "BAT 3600": only used to look the boat up, never shown to riders (they see the boat's name).
function lineLabel(section: Section): string {
  return section.journey ? `${section.journey.category} ${section.journey.number}`.trim() : '';
}

// The boat sailing this leg, when it is actually known (see utils/vesselResolver): usually null.
function vesselOf(section: Section, lakeId: string): Vessel | null {
  if (!section.journey) return null;
  const departure = section.departure.departureTimestamp;
  const date = departure === null ? undefined : timestampToDateTimeParts(departure).date;
  return resolveVesselForJourney(section.journey.name, lakeId, date, lineLabel(section));
}

// The pier number, but only at stops that have several piers; elsewhere it would just be noise.
function pierPlatform(section: Section): string | null {
  return hasMultiplePiers(section.departure.station) ? section.departure.platform : null;
}

// Between two boats: where riders change and how long they wait there.
function ChangeNote({ arriving, next }: { arriving: Section; next: Section }) {
  const { lang, t } = useUi();
  const arrival = arriving.arrival.arrivalTimestamp;
  const departure = next.departure.departureTimestamp;
  const wait = arrival !== null && departure !== null ? Math.round((departure - arrival) / 60) : null;
  return (
    <div className="mt-5 rounded-[10px] bg-surface-sunken px-3.5 py-2.5 font-body text-xs text-deep-lake md:text-sm">
      {t.changeAt} <span className="font-display font-medium">{pierLabel(arriving.arrival.station)}</span>
      {wait !== null && <> · {t.wait(minutesIn(wait, lang))}</>}
    </div>
  );
}

function StopList({ section }: { section: Section }) {
  const stops = section.journey?.passList?.length ? section.journey.passList : [section.departure, section.arrival];
  return (
    <ol className="m-0 list-none p-0 ps-[22px]">
      {stops.map((stop, idx) => {
        const isEndpoint = idx === 0 || idx === stops.length - 1;
        return (
          <li key={idx} className="relative pb-[18px] last:pb-0 md:pb-6">
            {/* One segment per gap, dot-to-dot, anchored to this li's own box edges - so it
                can't run past the last stop's dot regardless of that stop's text height. */}
            {idx < stops.length - 1 && (
              <span aria-hidden="true" className="absolute -start-[17px] top-1.5 -bottom-1.5 w-px bg-hairline" />
            )}
            <span
              aria-hidden="true"
              className={`absolute -start-[22px] top-[3px] box-border md:top-1 h-2.5 w-2.5 rounded-full border-2 ${
                isEndpoint ? 'border-alpine-sky bg-alpine-sky' : 'border-stone-grey bg-surface-card'
              }`}
            />
            <div className={`font-body text-sm md:text-base ${isEndpoint ? 'text-deep-lake' : 'text-stone-grey'}`}>{pierLabel(stop.station)}</div>
            <div className="mt-px font-body text-xs tabular-nums text-stone-grey md:text-sm">{formatTime(stopTimestamp(stop))}</div>
          </li>
        );
      })}
    </ol>
  );
}

interface TripDetailsProps {
  entry: BoatConnection;
  // The lake the trip was searched on - not derived from its piers: some piers belong to more
  // than one lake (Biel and Neuchatel/Murten share 14), and the lake is what picks the operator.
  lakeId: string;
  onBack: () => void;
}

export function TripDetails({ entry, lakeId, onBack }: TripDetailsProps) {
  // resolveVesselForJourney reads a synchronous cache that fills in async, after this component's
  // first render (see src/timetable/vesselsClient.ts) - this just re-renders once it does, so a
  // boat name that arrives a moment later actually shows up instead of staying blank all trip.
  useSyncExternalStore(subscribeVessels, getVesselsVersion, getVesselsVersion);
  const { t } = useUi();

  const first = entry.boatSections[0];
  const last = entry.boatSections[entry.boatSections.length - 1];

  const vessels = entry.boatSections.map((section) => vesselOf(section, lakeId));
  const vessel = vessels[0] ?? null;
  const ticketUrl = shopTicketUrl(entry, lakeId);
  const hasAmenities = !!vessel && vessel.amenities.length > 0;
  const firstPier = pierPlatform(first);

  return (
    <div>
      <button
        type="button"
        onClick={onBack}
        className="mb-5 hidden cursor-pointer border-0 bg-transparent p-0 font-body text-sm text-alpine-sky md:block"
      >
        {/* Phones have the back arrow in the top-left of the header instead. */}
        {t.backToDepartures}
      </button>

      <div className="max-w-[460px] rounded-[14px] bg-surface-card p-6 shadow-card md:max-w-[780px] md:rounded-[16px] md:p-10">
        <div className={`flex items-start justify-between gap-3 ${entry.disruptionReason ? 'mb-1.5 md:mb-2' : 'mb-3 md:mb-4'}`}>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 font-display text-base font-medium text-deep-lake md:text-2xl">
            <span>{pierLabel(first.departure.station)}</span>
            <Back className="h-4 w-4 flex-shrink-0 -scale-x-100 text-stone-grey rtl:scale-x-100" aria-hidden="true" />
            <span>{pierLabel(last.arrival.station)}</span>
          </div>
          {/* Same height as the title's first line, so the dot is centred on the title text. */}
          <span className="flex h-6 items-center md:h-7">
            <StatusBadge status={entry.status} />
          </span>
        </div>

        {entry.disruptionReason && (
          <div className="mb-3 flex items-start gap-2 rounded-[10px] border border-status-cancelled/25 bg-status-cancelled/10 px-3.5 py-2.5 md:mb-4">
            <Notice aria-hidden="true" className="h-5 w-5 flex-shrink-0 text-status-cancelled" />
            <p className="font-body text-xs leading-5 text-status-cancelled md:text-sm">{entry.disruptionReason}</p>
          </div>
        )}

        <div className={`flex flex-wrap items-center gap-2.5 ${hasAmenities ? 'mb-3 md:mb-3.5' : 'mb-4 md:mb-5'}`}>
          {firstPier && <PierBadge platform={firstPier} stop={{ id: first.departure.station.id, name: pierLabel(first.departure.station) }} lakeId={lakeId} />}
          {/* The boat's name with its kind (ship / paddle steamer) as an icon right after it. When
              the boat itself isn't known, fall back to its kind as text so this isn't a bare icon. */}
          <span className="inline-flex items-center gap-1.5 font-display text-sm font-medium text-deep-lake md:gap-2 md:text-base">
            {vessel?.name ?? (first.journey ? categoryInfo(first.journey.category, vessel, t).label : null)}
            {first.journey && <CategoryIcon category={first.journey.category} vessel={vessel} />}
          </span>
        </div>

        {hasAmenities && (
          <div className="mb-4 flex flex-wrap gap-2 md:mb-5" aria-label={t.onBoard}>
            {vessel.amenities.map((tag) => (
              <AmenityIcon key={tag} tag={tag} />
            ))}
          </div>
        )}

        <div className="mb-4 h-px bg-hairline md:mb-5" />

        <div className="mb-5">
          <ConnectionSummary entry={entry} size="detail" />
        </div>

        <div className="mb-6 flex flex-col gap-5">
          {entry.boatSections.map((section, idx) => (
            <div key={idx}>
              {entry.boatSections.length > 1 && (
                <div className="mb-3 flex flex-wrap items-center gap-2 font-body text-xs uppercase tracking-[0.04em] text-stone-grey md:text-[13px]">
                  {pierPlatform(section) && (
                    <PierBadge platform={pierPlatform(section)!} stop={{ id: section.departure.station.id, name: pierLabel(section.departure.station) }} lakeId={lakeId} />
                  )}
                  {vessels[idx] ? (
                    <span className="inline-flex items-center gap-1.5">
                      {vessels[idx]!.name}
                      {section.journey && <CategoryIcon category={section.journey.category} vessel={vessels[idx]} />}
                    </span>
                  ) : (
                    t.leg(idx + 1)
                  )}
                </div>
              )}
              <StopList section={section} />
              {idx < entry.boatSections.length - 1 && <ChangeNote arriving={section} next={entry.boatSections[idx + 1]} />}
            </div>
          ))}
        </div>

        <Button fullWidth href={ticketUrl ?? undefined} disabled={!ticketUrl} attrs={linkAttrs('event')} onClick={() => ticketUrl && trackTicketShop(lakeId, entry, ticketUrl)}>
          {t.buyTicket}
          {ticketUrl && <OpenExternal className="h-5 w-5" aria-hidden="true" />}
        </Button>
      </div>

      <TripLegend entry={entry} vessels={vessels} />
    </div>
  );
}
