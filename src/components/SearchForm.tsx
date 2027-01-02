import { useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { track } from '../analytics/track';
import { DateTime, Swap } from '../icons/lacus';
import { loadConnectedPiers } from '../connections';
import { isExactPierName, searchPiers } from '../piers';
import type { PierOption } from '../types';
import { useUi } from '../i18n/useUi';
import { routeText } from '../i18n/i18n';
import { formatDateTimeLabel } from '../utils';
import { Button } from './Button';

type Tab = 'route' | 'datetime';
type Field = 'origin' | 'destination';

interface SearchFormProps {
  lakeId: string;
  origin: PierOption;
  destination: PierOption;
  date: string;
  time: string;
  onOriginChange: (pier: PierOption) => void;
  onDestinationChange: (pier: PierOption) => void;
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
  // A pair given: search it at once (the rider has just completed it, so the props may not hold it
  // yet). None: search what the form shows.
  // `method` (analytics): 'swap' when the open form's swap reversed a full pair, else the completed pair.
  onSearch: (pair?: { origin: PierOption; destination: PierOption }, method?: 'auto' | 'swap') => void;
  isLoading: boolean;
  // After a search the form folds into a one-line summary that re-opens on tap.
  collapsed: boolean;
  onExpand: () => void;
  // From the collapsed summary: reverse the direction and search again at once.
  onSwapSearch: () => void;
  // A pier id: the form was opened with this origin preset, so it opens the destination list.
  openDestinationFor?: string | null;
}

const EMPTY_PIER: PierOption = { id: '', name: '' };

interface PierPickerProps {
  lakeId: string;
  align: 'left' | 'right';
  query: string;
  excludeId?: string;
  allowedIds?: Set<string>;
  onPick: (pier: PierOption) => void;
}

// Suggestions for the field being typed in. With no text the popular piers are shown as
// presets (or every remaining pier with trips once the other field is chosen).
function PierPicker({ lakeId, align, query, excludeId, allowedIds, onPick }: PierPickerProps) {
  const { t } = useUi();
  const options = useMemo(() => searchPiers(lakeId, query, excludeId, allowedIds), [lakeId, query, excludeId, allowedIds]);

  return (
    <ul
      role="listbox"
      className="m-0 mt-6 flex max-h-[260px] list-none flex-col gap-3 overflow-y-auto border-t border-hairline p-0 pt-5"
    >
      {options.map((pier) => (
        <li key={pier.id} role="option" aria-selected={false}>
          <button
            type="button"
            // Keep focus in the input so the list doesn't close before the tap registers.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(pier)}
            className={`block w-full cursor-pointer border-0 bg-transparent py-0.5 font-body text-base text-deep-lake ${
              align === 'right' ? 'text-end' : 'text-start'
            }`}
          >
            {pier.name}
          </button>
        </li>
      ))}
      {options.length === 0 && (
        <li className="font-body text-sm text-stone-grey">
          {query.trim() ? t.noMatchingPier : t.noBoatsWeek}
        </li>
      )}
    </ul>
  );
}

interface PierFieldProps {
  label: string;
  align: 'left' | 'right';
  pier: PierOption;
  // Text being typed while the field is active; null when the field is at rest.
  draft: string | null;
  inputRef: Ref<HTMLInputElement>;
  onFocus: () => void;
  onBlur: () => void;
  onDraftChange: (text: string) => void;
  onEnter: () => void;
  onEscape: () => void;
}

function PierField({ label, align, pier, draft, inputRef, onFocus, onBlur, onDraftChange, onEnter, onEscape }: PierFieldProps) {
  const { t } = useUi();
  return (
    <label className={`block min-w-0 flex-1 ${align === 'right' ? 'text-end' : ''}`}>
      <span className="block font-body text-[13px] text-stone-grey">{label}</span>
      <input
        ref={inputRef}
        value={draft ?? pier.name}
        placeholder={t.selectPier}
        autoComplete="off"
        role="combobox"
        aria-expanded={draft !== null}
        onFocus={(e) => {
          e.currentTarget.select();
          onFocus();
        }}
        onBlur={onBlur}
        onChange={(e) => onDraftChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onEnter();
          } else if (e.key === 'Escape') {
            onEscape();
          }
        }}
        className={`mt-0.5 w-full min-w-0 truncate border-0 bg-transparent p-0 font-display text-lg font-semibold text-deep-lake outline-none placeholder:text-stone-grey md:text-2xl ${
          align === 'right' ? 'text-end' : ''
        }`}
      />
    </label>
  );
}

export function SearchForm({
  lakeId,
  origin,
  destination,
  date,
  time,
  onOriginChange,
  onDestinationChange,
  onDateChange,
  onTimeChange,
  onSearch,
  isLoading,
  collapsed,
  onExpand,
  onSwapSearch,
  openDestinationFor,
}: SearchFormProps) {
  const { lang, t, locale } = useUi();
  const [tab, setTab] = useState<Tab>('route');
  const [activeField, setActiveField] = useState<Field | null>(null);
  // What the user has typed into the active field. null = untouched, so the suggestions
  // show the presets instead of filtering by the currently selected pier's name.
  const [typed, setTyped] = useState<string | null>(null);
  const originInputRef = useRef<HTMLInputElement>(null);

  // For every pier, the piers a search from this date and time finds a trip to. The pickers offer
  // only those pairs, so a rider can never pick two piers that give "No trips found". Null while it
  // loads, or when the timetable package can't answer for the date (then nothing is filtered).
  const [connected, setConnected] = useState<Map<string, Set<string>> | null>(null);
  useEffect(() => {
    let cancelled = false;
    setConnected(null);
    loadConnectedPiers(date, time, lakeId).then((pairs) => {
      if (!cancelled) setConnected(pairs);
    });
    return () => {
      cancelled = true;
    };
  }, [date, time, lakeId]);

  // The piers each field may offer, given the pier in the other one.
  const allowed = useMemo(() => {
    if (!connected) return { origin: undefined, destination: undefined };
    const all = [...connected.keys()];
    const known = (id: string) => Boolean(id) && connected.has(id);
    return {
      origin: new Set(
        known(destination.id) ? all.filter((id) => connected.get(id)!.has(destination.id)) : all.filter((id) => connected.get(id)!.size > 0),
      ),
      destination: known(origin.id) ? connected.get(origin.id)! : new Set(all.filter((id) => all.some((from) => connected.get(from)!.has(id)))),
    } satisfies Record<Field, Set<string> | undefined>;
  }, [connected, origin.id, destination.id]);
  const allowedFor = (field: Field) => allowed[field];

  // Swapping is offered only when boats run the other way too.
  const canSwap = !connected || !connected.has(destination.id) || !origin.id || connected.get(destination.id)!.has(origin.id);

  // A new date or time can leave the chosen pair with no boat: the destination (and an origin with
  // no boat at all) is then cleared, so the rider picks again from what sails.
  useEffect(() => {
    if (collapsed || !connected || !origin.id || !connected.has(origin.id)) return;
    const onward = connected.get(origin.id)!;
    if (onward.size === 0) onOriginChange(EMPTY_PIER);
    if (destination.id && !onward.has(destination.id)) onDestinationChange(EMPTY_PIER);
    // Only a new answer for a new date, time or lake is checked here; picks are filtered already.
  }, [connected]);

  // Once a search has been made the form folds up. Whatever tab it was on, it must reopen on
  // the origin/destination tab when the rider taps the summary, not on date and time.
  useEffect(() => {
    if (!collapsed) return;
    setTab('route');
    setActiveField(null);
    setTyped(null);
  }, [collapsed]);

  const destinationInputRef = useRef<HTMLInputElement>(null);

  // Opened from a pier alone: show where boats go from it, as if the rider had just picked it. The
  // list is opened directly, since iPhone Safari ignores a focus that no tap asked for.
  useEffect(() => {
    if (!openDestinationFor || collapsed) return;
    openField('destination');
    destinationInputRef.current?.focus({ preventScroll: true });
    // Only a newly preset pier opens the list, not the form folding or unfolding later.
  }, [openDestinationFor]);

  const dateTimeLabel = formatDateTimeLabel(date, time, locale);
  const routeLabel = routeText(origin.name || t.origin, destination.name || t.destination, lang);
  const canSearch = Boolean(origin.id && destination.id) && !isLoading;

  function closePicker() {
    setActiveField(null);
    setTyped(null);
  }

  // Leaving a field the rider cleared (backspaced to empty) but never picked a new pier in must
  // actually clear it, not silently snap back to whatever was selected before - otherwise
  // deleting the destination and tapping Origin looks like it did nothing.
  function handleBlur(field: Field) {
    if (typed !== null && !typed.trim()) {
      (field === 'origin' ? onOriginChange : onDestinationChange)(EMPTY_PIER);
    }
    closePicker();
  }

  function openField(field: Field) {
    setActiveField(field);
    setTyped(null);
  }

  function swap() {
    if (!canSwap) return;
    onOriginChange(destination);
    onDestinationChange(origin);
    closePicker();
    // A full pair reversed is a new trip: show it at once, as the folded summary's swap does.
    if (origin.id && destination.id) onSearch({ origin: destination, destination: origin }, 'swap');
  }

  function pick(field: Field, pier: PierOption, method: 'tap' | 'enter' | 'exact_name' = 'tap') {
    track('select_pier', { lake_id: lakeId, pier_id: pier.id, pier_role: field === 'origin' ? 'from' : 'to', ui_location: 'search_form', input_method: method });
    (field === 'origin' ? onOriginChange : onDestinationChange)(pier);
    closePicker();
    const pair = field === 'origin' ? { origin: pier, destination } : { origin, destination: pier };
    if (field === 'origin' && !destination.id) {
      // Origin settled: carry straight on to the destination and open its suggestions.
      destinationInputRef.current?.focus();
    } else {
      (field === 'origin' ? originInputRef : destinationInputRef).current?.blur();
    }
    // Both piers chosen: the trips show at once, no Search tap needed (owner, 2026-12-25). The
    // button stays for a new date or time.
    if (pair.origin.id && pair.destination.id && pair.origin.id !== pair.destination.id) onSearch(pair, 'auto');
  }

  // Typing an exact, unambiguous name ("Weggis") picks it without needing a tap. A name that
  // is also the start of another pier ("Meggen" / "Meggenhorn") waits for an explicit choice.
  function handleTyping(field: Field, text: string) {
    setTyped(text);
    if (!text.trim()) return;
    const excludeId = (field === 'origin' ? destination.id : origin.id) || undefined;
    const matches = searchPiers(lakeId, text, excludeId, allowedFor(field));
    if (matches.length === 1 && isExactPierName(matches[0], text)) pick(field, matches[0], 'exact_name');
  }

  function pickFirstMatch(field: Field) {
    const excludeId = (field === 'origin' ? destination.id : origin.id) || undefined;
    const [first] = searchPiers(lakeId, typed ?? '', excludeId, allowedFor(field));
    if (first) pick(field, first, 'enter');
  }

  if (collapsed) {
    // The two ends reopen the form; the swap button between them reverses the trip.
    return (
      <div className="flex items-center gap-2.5 rounded-xl bg-surface-card px-3.5 py-3 shadow-card md:gap-4 md:rounded-[16px] md:px-6 md:py-5">
        <button
          type="button"
          onClick={onExpand}
          className="min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-0 text-start"
        >
          <div className="font-body text-[10px] text-stone-grey md:text-[11px]">{t.origin}</div>
          <div className="truncate font-display text-sm font-semibold text-deep-lake md:text-base">{origin.name}</div>
        </button>
        <button
          type="button"
          onClick={onSwapSearch}
          disabled={!canSwap}
          aria-label={t.swap}
          title={canSwap ? t.swap : t.noTripsOtherWay}
          className="flex h-10 w-10 flex-shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-hairline bg-surface-page text-deep-lake transition-colors hover:bg-surface-sunken disabled:cursor-default disabled:opacity-35 disabled:hover:bg-surface-page"
        >
          <Swap className="h-5 w-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onExpand}
          className="min-w-0 flex-1 cursor-pointer border-0 bg-transparent p-0 text-end"
        >
          <div className="font-body text-[10px] text-stone-grey md:text-[11px]">{t.destination}</div>
          <div className="truncate font-display text-sm font-semibold text-deep-lake md:text-base">{destination.name}</div>
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="relative pt-9 md:pt-11">
        {/* The inactive tab peeks out from behind the main card: its left edge is flush with the card and
            its padding matches the card's, so its text lines up with the fields below. */}
        <button
          type="button"
          onClick={() => {
            setTab(tab === 'route' ? 'datetime' : 'route');
            closePicker();
          }}
          className="absolute start-0 top-0 z-[1] max-w-[62%] cursor-pointer truncate rounded-[14px] border-0 bg-surface-card px-5 pb-5 pt-2 text-start font-display text-sm font-semibold text-deep-lake shadow-card md:max-w-[50%] md:px-8 md:pb-[22px] md:pt-3 md:text-[15px]"
        >
          {tab === 'route' ? dateTimeLabel : routeLabel}
        </button>

        <div className="relative z-[2] rounded-[14px] bg-surface-card p-5 shadow-card md:rounded-[16px] md:p-8">
          {/* Both tabs are always laid out in the same cell of a grid, and the inactive one is only
              hidden. The card is therefore always as tall as the taller of the two, so switching tabs
              never resizes it or moves anything below it. */}
          <div className="grid">
            <div
              className={`col-start-1 row-start-1 ${tab === 'route' ? '' : 'invisible'}`}
              aria-hidden={tab !== 'route'}
            >
              <div className="flex items-center gap-3 md:gap-5">
                <PierField
                  label={t.origin}
                  align="left"
                  pier={origin}
                  draft={activeField === 'origin' ? (typed ?? origin.name) : null}
                  inputRef={originInputRef}
                  onFocus={() => openField('origin')}
                  onBlur={() => handleBlur('origin')}
                  onDraftChange={(text) => handleTyping('origin', text)}
                  onEnter={() => pickFirstMatch('origin')}
                  onEscape={closePicker}
                />
                <div className="h-11 w-px bg-hairline" aria-hidden="true" />
                <button
                  type="button"
                  onClick={swap}
                  disabled={!canSwap}
                  aria-label={t.swap}
                  title={canSwap ? t.swap : t.noTripsOtherWay}
                  className="flex h-10 w-10 flex-shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-hairline bg-surface-page text-deep-lake transition-colors hover:bg-surface-sunken disabled:cursor-default disabled:opacity-35 disabled:hover:bg-surface-page"
                >
                  <Swap className="h-5 w-5" aria-hidden="true" />
                </button>
                <div className="h-11 w-px bg-hairline" aria-hidden="true" />
                <PierField
                  label={t.destination}
                  align="right"
                  pier={destination}
                  draft={activeField === 'destination' ? (typed ?? destination.name) : null}
                  inputRef={destinationInputRef}
                  onFocus={() => openField('destination')}
                  onBlur={() => handleBlur('destination')}
                  onDraftChange={(text) => handleTyping('destination', text)}
                  onEnter={() => pickFirstMatch('destination')}
                  onEscape={closePicker}
                />
              </div>

              {activeField && (
                <PierPicker
                  key={activeField}
                  lakeId={lakeId}
                  align={activeField === 'origin' ? 'left' : 'right'}
                  query={typed ?? ''}
                  excludeId={(activeField === 'origin' ? destination.id : origin.id) || undefined}
                  allowedIds={allowedFor(activeField)}
                  onPick={(pier) => pick(activeField, pier)}
                />
              )}
            </div>
            <div
              className={`col-start-1 row-start-1 ${tab === 'datetime' ? '' : 'invisible'}`}
              aria-hidden={tab !== 'datetime'}
            >
              <div className="font-body text-[13px] text-stone-grey">{t.dateAndTime}</div>
              {/* The value is the control: a transparent native date-time input lies over it, so a
                  tap opens the phone's own picker (and a click opens the browser's on desktop). */}
              <div className="relative flex items-center justify-between gap-3 py-2.5">
                <span className="font-display text-[22px] font-semibold text-deep-lake md:text-[28px]">{dateTimeLabel}</span>
                <DateTime className="h-6 w-6 flex-shrink-0 text-alpine-sky" aria-hidden="true" />
                <input
                  type="datetime-local"
                  value={`${date}T${time}`}
                  onChange={(e) => {
                    const [nextDate, nextTime] = e.target.value.split('T');
                    if (nextDate && nextTime) {
                      onDateChange(nextDate);
                      onTimeChange(nextTime);
                    }
                  }}
                  onClick={(e) => e.currentTarget.showPicker?.()}
                  aria-label={t.dateAndTime}
                  className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <Button onClick={() => onSearch()} disabled={!canSearch}>
          {isLoading ? t.searching : t.navSearch}
        </Button>
      </div>
    </div>
  );
}
