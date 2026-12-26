// The played-back minute, shared by the map, the timeline and the phone picture without
// re-rendering React on every frame.
import { useEffect, useState } from 'react';

export class Clock {
  t = 0;
  private listeners = new Set<() => void>();
  set(t: number) {
    if (t === this.t) return;
    this.t = t;
    this.listeners.forEach((listener) => listener());
  }
  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

/** The clock's whole minute, as React state (re-renders once a minute of played time). */
export function useMinute(clock: Clock): number {
  const [minute, setMinute] = useState(() => Math.floor(clock.t));
  useEffect(() => {
    const update = () => setMinute(Math.floor(clock.t));
    update();
    return clock.subscribe(update);
  }, [clock]);
  return minute;
}

/** True while the element is on screen and the tab is visible. */
export function useOnScreen(ref: React.RefObject<Element | null>, margin = '0px'): boolean {
  const [inView, setInView] = useState(false);
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || !document.hidden);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => setInView(entries[entries.length - 1].isIntersecting), { rootMargin: margin });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, margin]);
  useEffect(() => {
    const onChange = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return inView && visible;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
}
