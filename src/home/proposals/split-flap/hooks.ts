// Small motion helpers for the split-flap proposal: is a part on screen (and the tab visible), does
// the visitor ask for reduced motion, and how far has a part scrolled through the viewport.
import { useEffect, useRef, useState, type RefObject } from 'react';

const reduceQuery = () => window.matchMedia('(prefers-reduced-motion: reduce)');

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => reduceQuery().matches);
  useEffect(() => {
    const query = reduceQuery();
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

/** True while the element is near the viewport and the tab is visible: loops run only then. */
export function useActive(ref: RefObject<Element | null>, margin = '120px'): boolean {
  const [inView, setInView] = useState(false);
  const [shown, setShown] = useState(() => !document.hidden);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin]);
  useEffect(() => {
    const update = () => setShown(!document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return inView && shown;
}

/**
 * Scroll progress of an element through the viewport, like CSS `view()`: 0 when its top reaches the
 * bottom of the screen, 1 when its bottom leaves the top. Written to the element as `--p` (no React
 * render) and handed to `onChange`. Listens only while the element is near the screen; with reduced
 * motion it stays at 1 (the settled state).
 */
export function useViewProgress(ref: RefObject<HTMLElement | null>, onChange?: (p: number) => void): void {
  const reduced = useReducedMotion();
  const callback = useRef(onChange);
  useEffect(() => {
    callback.current = onChange;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced) {
      el.style.setProperty('--p', '1');
      callback.current?.(1);
      return;
    }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height)));
      el.style.setProperty('--p', p.toFixed(4));
      callback.current?.(p);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    let listening = false;
    const listen = (on: boolean) => {
      if (on === listening) return;
      listening = on;
      if (on) {
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        schedule();
      } else {
        window.removeEventListener('scroll', schedule);
        window.removeEventListener('resize', schedule);
      }
    };
    const io = new IntersectionObserver(([entry]) => {
      listen(entry.isIntersecting);
      measure();
    });
    io.observe(el);
    measure();
    return () => {
      io.disconnect();
      listen(false);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref, reduced]);
}

/** Counts up to `target` once the element is first on screen (straight to it with reduced motion). */
export function useCountUp(ref: RefObject<Element | null>, target: number, duration = 1400): number {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(0);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || started) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setStarted(true);
    }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, started]);
  useEffect(() => {
    if (!started) return;
    if (reduced) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [started, target, duration, reduced]);
  return value;
}
