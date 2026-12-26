import { useState } from 'react';
import { useActive, useLoop, useReducedMotion } from './hooks';

/** A number that counts up from zero the first time it is seen (settled at once for reduced motion). */
export function CountUp({ value, from = 0, decimals = 0, duration = 1.4, grouping = true }: { value: number; from?: number; decimals?: number; duration?: number; grouping?: boolean }) {
  const reduce = useReducedMotion();
  const [ref, active, seen] = useActive<HTMLSpanElement>('0px 0px -15% 0px');
  const [t, setT] = useState(0);
  useLoop(active && !reduce && t < 1, (dt) => setT((x) => Math.min(1, x + dt / duration)));
  const shown = reduce ? value : seen ? from + (value - from) * (1 - (1 - t) ** 3) : from;
  const format = { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: grouping };
  const text = shown.toLocaleString('en-GB', format);
  const final = value.toLocaleString('en-GB', format);
  return (
    <span ref={ref} className="pp-steamers-num" role="img" aria-label={final}>
      {/* the final value reserves the width, so nothing moves while it counts */}
      <span aria-hidden="true" className="pp-steamers-num-ghost">{final}</span>
      <span aria-hidden="true" className="pp-steamers-num-live">{text}</span>
    </span>
  );
}
