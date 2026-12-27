import { useEffect, useRef, useState } from 'react';
import { getTimetable } from '../../timetable/client';
import type { SearchIndex } from '../../timetable/search';
import { loadLakeShape, type LakeShape } from '../proposals/kit';

/** Whether the element is within `rootMargin` of the viewport. `once` keeps it true after the first time. */
export function useInView<T extends Element>(rootMargin = '0px', once = false) {
  const ref = useRef<T>(null);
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
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [rootMargin, once]);
  return [ref, inView] as const;
}

export function useReducedMotion() {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduce, setReduce] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(query).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const update = () => setReduce(mq.matches);
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduce;
}

export function usePageVisible() {
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden');
  useEffect(() => {
    const update = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return visible;
}

export type LoadState = 'idle' | 'loading' | 'ready' | 'failed';

/** A lake's package and true shape, fetched only once `enabled` turns true (a chapter nearing the viewport). */
export function useLazyLake(lakeId: string, enabled: boolean) {
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [shape, setShape] = useState<LakeShape | null>(null);
  const [state, setState] = useState<LoadState>('idle');
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    setState('loading');
    void getTimetable(lakeId).then((loaded) => {
      if (!live) return;
      if (loaded) {
        setIndex(loaded.index);
        setState('ready');
      } else setState('failed');
    });
    void loadLakeShape(lakeId).then((s) => live && setShape(s));
    return () => {
      live = false;
    };
  }, [lakeId, enabled]);
  return { index, shape, state };
}
