import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';

const subscribeMedia = (query: string) => (notify: () => void) => {
  const list = window.matchMedia(query);
  list.addEventListener('change', notify);
  return () => list.removeEventListener('change', notify);
};

/** A media query's current answer, following changes. */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    subscribeMedia(query),
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)');

const subscribeVisibility = (notify: () => void) => {
  document.addEventListener('visibilitychange', notify);
  return () => document.removeEventListener('visibilitychange', notify);
};
/** False while the tab is hidden. */
export const usePageVisible = () =>
  useSyncExternalStore(
    subscribeVisibility,
    () => !document.hidden,
    () => true,
  );

/** Whether the element is on screen. With `once`, it stays true after the first time. */
export function useInView(ref: RefObject<Element | null>, { once = false, margin = '0px', threshold = 0 } = {}): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) setInView(false);
      },
      { rootMargin: margin, threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, once, margin, threshold]);
  return inView;
}

/** A number that counts towards `target` (about 0.5 s) once `started`, from 0 the first time and from
 *  the last value after that; with reduced motion it is simply the target. */
export function useCountTo(target: number, started = true): number {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(0);
  const current = useRef(0);
  useEffect(() => {
    if (reduce || !started) return;
    let raf = 0;
    let t0 = 0;
    const from = current.current;
    const step = (now: number) => {
      if (!t0) t0 = now;
      const p = Math.min(1, (now - t0) / 520);
      const value = Math.round(from + (target - from) * (1 - (1 - p) ** 3));
      current.current = value;
      setShown(value);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, started, reduce]);
  if (reduce) return target;
  return started ? shown : 0;
}
