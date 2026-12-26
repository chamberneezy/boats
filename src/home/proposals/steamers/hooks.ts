import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

function mediaStore(query: string) {
  return {
    subscribe: (cb: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    get: () => window.matchMedia(query).matches,
  };
}
const stores = new Map<string, ReturnType<typeof mediaStore>>();
export function useMedia(query: string): boolean {
  let store = stores.get(query);
  if (!store) {
    store = mediaStore(query);
    stores.set(query, store);
  }
  return useSyncExternalStore(store.subscribe, store.get, () => false);
}

export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)');
export const usePhone = () => useMedia('(max-width: 719px)');

function useVisibleTab(): boolean {
  return useSyncExternalStore(
    (cb) => {
      document.addEventListener('visibilitychange', cb);
      return () => document.removeEventListener('visibilitychange', cb);
    },
    () => !document.hidden,
    () => true,
  );
}

/** Whether the element is on screen (with a margin) and the tab is visible: loops run only then. */
export function useActive<T extends Element>(margin = '0px'): [React.RefObject<T | null>, boolean, boolean] {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  const [seen, setSeen] = useState(false);
  const visible = useVisibleTab();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setSeen(true);
      },
      { rootMargin: margin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return [ref, inView && visible, seen];
}

/** A requestAnimationFrame loop that runs while `on`, calling `step(dtSeconds)`. */
export function useLoop(on: boolean, step: (dt: number) => void) {
  const stepRef = useRef(step);
  useEffect(() => {
    stepRef.current = step;
  });
  useEffect(() => {
    if (!on) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      stepRef.current(dt);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [on]);
}

/** Adds the reveal class once the element first comes into view (rise / slide-in headings). */
export function useReveal<T extends Element>(): [React.RefObject<T | null>, boolean] {
  const [ref, , seen] = useActive<T>('0px 0px -12% 0px');
  return [ref, seen];
}
