import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Info } from '../icons/lacus';
import { linkAttrs } from '../analytics/track';
import { useUi } from '../i18n/useUi';

// A map's data credit behind a small ⓘ in its corner (owner, 2026-12-23: no credit text lying on the
// maps, on every platform): one tap shows it, a tap elsewhere or Escape hides it. OpenStreetMap's
// rules want the credit on the map or one tap away from it, so it is never moved off the map
// altogether; every source is also listed on the About page.
export function MapCredit({ children, side = 'left', tone = 'dark', className = '' }: {
  children: ReactNode;
  /** The corner it sits in; the credit opens towards the map's middle. */
  side?: 'left' | 'right';
  /** dark: over the relief maps (Deep Lake); light: over the street map. */
  tone?: 'dark' | 'light';
  className?: string;
}) {
  const { t } = useUi();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const away = (event: Event) => box.current && !box.current.contains(event.target as Node) && setOpen(false);
    const key = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  const dark = tone === 'dark';
  return (
    <div
      ref={box}
      {...linkAttrs('none')}
      className={`absolute bottom-2 z-[3] flex max-w-[calc(100%-16px)] items-end gap-1.5 ${side === 'left' ? 'left-2 flex-row' : 'right-2 flex-row-reverse'} ${className}`}
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        aria-label={t.mapCredits}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((was) => !was)}
        className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-[6px] border-0 p-0 ${
          dark ? 'bg-deep-lake/70 text-chalk/80 hover:text-chalk' : 'bg-surface-card/85 text-deep-lake/70 hover:text-deep-lake'
        }`}
      >
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <span
        id={id}
        hidden={!open}
        className={`rounded-[6px] px-2 py-1 font-body text-[11px] leading-4 [&_a]:underline ${
          dark ? 'bg-deep-lake/85 text-chalk [&_a]:text-chalk' : 'bg-surface-card/95 text-deep-lake [&_a]:text-deep-lake'
        }`}
      >
        {children}
      </span>
    </div>
  );
}

/** The relief maps' credit: Mapzen's elevation and OpenStreetMap's lake outlines. */
export function ReliefCredit() {
  const { t } = useUi();
  return (
    <>
      {t.reliefCredit[0]}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
        OpenStreetMap
      </a>
      {t.reliefCredit[1]}
    </>
  );
}
