// "Select on map": the hero's 3D relief of Lake Lucerne as a map the visitor can move and zoom,
// with every pier of the lake on it (public/hero/map.html, in a frame). The first tap is the
// departure, the second the arrival, a third starts again; the way between them is drawn over the
// water. It plays Luzern to Vitznau by itself until a pier is tapped. This component keeps the
// choice; the map reports taps (postMessage) and is told what to show (its window.__map).
import { useEffect, useRef, useState } from 'react';
import { MapCredit, ReliefCredit } from '../components/MapCredit';
import { findPierInLake } from '../piers';
import { EXAMPLE_FROM, EXAMPLE_TO, MAP_LAKE_ID, MAP_PIERS, MAP_SRC, dur } from './data';
import { useHomeText } from './homeText';
import { useInterval, useIsMobile, useOnScreen, useReducedMotion } from './hooks';
import { AppCard, Field, StepRail, type Step } from './parts';

const STEPS = 8;
const EXAMPLE = { from: EXAMPLE_FROM.pier.id, to: EXAMPLE_TO.pier.id };

type MapWindow = Window & {
  __heroPaused?: boolean;
  __map?: { select: (from: string | null, to: string | null) => void; pulse: (id: string | null) => void; zoomBy: (factor: number) => void; home: () => void };
};

// The boat's minutes between two of the piers the handoff gave times for; unknown for the rest.
function minutesBetween(from: string, to: string): number | null {
  const a = MAP_PIERS.find((p) => p.pier.id === from), b = MAP_PIERS.find((p) => p.pier.id === to);
  return a && b ? Math.abs(a.minutes - b.minutes) : null;
}

export function MapDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const mobile = useIsMobile();
  const reduce = useReducedMotion();
  const { lang, ui, h } = useHomeText();
  const onScreen = useOnScreen(ref);
  const [step, setStep] = useState(0);
  const [manual, setManual] = useState<{ from: string | null; to: string | null } | null>(null);
  // The map is a 3D scene of its own: it is created when the section first comes into view.
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    if (onScreen) setMounted(true);
  }, [onScreen]);
  useEffect(() => setTouch(window.matchMedia?.('(pointer: coarse)').matches ?? false), []);
  useInterval(() => setStep((k) => (k + 1) % STEPS), 1500, onScreen && !reduce && manual === null);

  const k = reduce ? STEPS - 1 : step;
  const from = manual ? manual.from : k >= 2 ? EXAMPLE.from : null;
  const to = manual ? manual.to : k >= 4 ? EXAMPLE.to : null;
  const pulse = manual ? null : k === 1 ? EXAMPLE.from : k === 3 ? EXAMPLE.to : null;
  const fromPier = findPierInLake(MAP_LAKE_ID, from) ?? null;
  const toPier = findPierInLake(MAP_LAKE_ID, to) ?? null;
  const both = Boolean(fromPier && toPier);

  // The latest choice, for the tap handler below (which is set up once).
  const choice = useRef({ from, to, manual: manual !== null });
  choice.current = { from, to, manual: manual !== null };
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      const data = event.data as { type?: string; event?: string; id?: string };
      if (data?.type !== 'lacus-map') return;
      if (data.event === 'ready') setReady(true);
      if (data.event === 'pick' && data.id && findPierInLake(MAP_LAKE_ID, data.id)) {
        const now = choice.current;
        // The first tap always starts a route of the visitor's own, whatever the example was showing.
        if (!now.manual || !now.from || now.to) setManual({ from: data.id, to: null });
        else if (data.id !== now.from) setManual({ from: now.from, to: data.id });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Tell the map what to show, and let it rest while it is off screen.
  const map = () => (frame.current?.contentWindow as MapWindow | null | undefined) ?? null;
  useEffect(() => {
    if (ready) map()?.__map?.select(from, to);
  }, [ready, from, to]);
  useEffect(() => {
    if (ready) map()?.__map?.pulse(pulse);
  }, [ready, pulse]);
  useEffect(() => {
    const w = map();
    if (w) w.__heroPaused = !onScreen;
  }, [ready, onScreen]);

  const minutes = both ? minutesBetween(from!, to!) : null;
  const summary = both ? (minutes !== null ? h.directAbout(dur(minutes, ui)) : h.routeSet) : h.twoPiersNeeded;

  const stepIndex = !fromPier ? 0 : !toPier ? 1 : 2;
  const steps: Step[] = [
    { label: h.stepTapFrom, value: fromPier?.name ?? '' },
    { label: h.stepTapTo, value: toPier?.name ?? '' },
    { label: h.stepSeeBetween, value: both && minutes !== null ? h.about(dur(minutes, ui)) : '' },
  ].map((s, i) => ({ ...s, state: i < stepIndex || (i === 2 && both) ? 'done' : i === stepIndex ? 'current' : 'todo' }));


  const heading = (
    <div className="hm-head">
      <span className="hm-eyebrow">{h.mapEyebrow}</span>
      <h2 className="hm-h2">{h.mapTitle}</h2>
      <p className="hm-p">{mobile ? h.mapText : h.mapTextTry}</p>
    </div>
  );

  const fields = (
    <div className="hm-fields">
      <Field label={h.fieldFrom} value={fromPier?.name ?? h.tapAPier} filled={!!fromPier} />
      <div className="hm-vhair" />
      <Field label={h.fieldTo} value={toPier?.name ?? h.tapAPier} filled={!!toPier} />
    </div>
  );

  const panel = (
    <div className="hm-map">
      {mounted && <iframe ref={frame} className="hm-map-frame" src={lang === 'en' ? MAP_SRC : `${MAP_SRC}?lang=${lang}`} title={h.mapFrameTitle} />}
      <div className="hm-map-tools">
        <button type="button" aria-label={h.zoomIn} onClick={() => map()?.__map?.zoomBy(0.65)}>
          +
        </button>
        <button type="button" aria-label={h.zoomOut} onClick={() => map()?.__map?.zoomBy(1.5)}>
          −
        </button>
      </div>
      <span className="hm-map-hint">{touch ? h.hintTouch : h.hintMouse}</span>
      <MapCredit className="hm-map-credit">
        <ReliefCredit />
      </MapCredit>
      {!mobile && (
        <div className="hm-card hm-map-card">
          {fields}
          <div className="hm-hair" />
          <div className="hm-map-foot">
            <span>{summary}</span>
          </div>
        </div>
      )}
    </div>
  );

  const app = (
    <AppCard title={h.mapAppTitle}>
      {mobile ? h.mapAppText : h.mapAppTextLong}
    </AppCard>
  );

  if (mobile) {
    return (
      <div id="how-map" className="hm-demo" ref={ref}>
        {heading}
        {panel}
        <div className="hm-card hm-m-card">
          {fields}
          <div className="hm-hair" />
          <div className="hm-map-foot">
            <span>{summary}</span>
          </div>
        </div>
        {app}
      </div>
    );
  }

  return (
    <div id="how-map" className="hm-demo hm-demo--right" ref={ref}>
      {panel}
      <div className="hm-col">
        {heading}
        <StepRail steps={steps} />
        {app}
      </div>
    </div>
  );
}
