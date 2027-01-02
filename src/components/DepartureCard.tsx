import { Back } from '../icons/lacus';
import { useUi } from '../i18n/useUi';
import { pierLabel } from '../piers';
import type { BoatConnection } from '../types';
import { Button } from './Button';
import { CategoryPill } from './CategoryPill';
import { ConnectionSummary } from './ConnectionSummary';
import { StatusBadge } from './StatusBadge';

interface DepartureCardProps {
  entry: BoatConnection;
  // 'hero' is the "next departure" card with a View details button; 'list' the compact rows.
  variant: 'hero' | 'list';
  onOpen: () => void;
  // Analytics: GTM's exposure attributes (empty while analytics is off).
  attrs?: Record<string, string>;
}

export function DepartureCard({ entry, variant, onOpen, attrs }: DepartureCardProps) {
  const { t } = useUi();
  const first = entry.boatSections[0];
  const last = entry.boatSections[entry.boatSections.length - 1];
  const isHero = variant === 'hero';

  return (
    <div
      {...attrs}
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        // Only for the card itself; a key press on the inner button already becomes a click.
        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onOpen();
        }
      }}
      className={`flex cursor-pointer flex-col rounded-[14px] bg-surface-card shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alpine-sky md:rounded-[16px] ${
        isHero ? 'gap-3.5 p-5 md:gap-6 md:p-9' : 'gap-3.5 p-[18px] md:gap-[18px] md:p-7'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div
          className={`flex min-w-0 items-center gap-2 font-display font-medium text-deep-lake ${
            isHero ? 'text-base md:text-2xl' : 'text-sm md:text-[17px]'
          }`}
        >
          <span className="truncate">{pierLabel(first.departure.station)}</span>
          <Back className="h-4 w-4 flex-shrink-0 -scale-x-100 text-stone-grey rtl:scale-x-100" aria-hidden="true" />
          <span className="truncate">{pierLabel(last.arrival.station)}</span>
        </div>
        <span className="inline-flex flex-shrink-0 items-center gap-1.5 md:gap-2">
          <StatusBadge status={entry.status} />
          {first.journey && <CategoryPill category={first.journey.category} compactOnMobile />}
        </span>
      </div>

      <ConnectionSummary entry={entry} size={isHero ? 'hero' : 'card'} />

      {isHero && (
        // No handler of its own: the click reaches the card, which opens the trip once.
        <Button fullWidth>{t.viewDetails}</Button>
      )}
    </div>
  );
}
