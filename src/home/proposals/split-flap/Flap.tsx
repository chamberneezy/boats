// One split-flap character, and a row of them. When the character changes, the flap really turns:
// it steps through the last few characters of the drum before the new one (as a station board's
// drum does), each step a top half falling and a bottom half landing. Reduced motion: no turning.
import { memo, useEffect, useRef, useState, type CSSProperties } from 'react';

const DRUM = ' ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789:.-';
const NBSP = '\u00a0';
const show = (ch: string) => (ch === ' ' ? NBSP : ch);

/** The characters a flap shows on its way from `from` to `to` (the last up to three before `to`, then `to`). */
function path(from: string, to: string): string[] {
  const a = DRUM.indexOf(from);
  const b = DRUM.indexOf(to);
  if (a < 0 || b < 0) return [to];
  const distance = (b - a + DRUM.length) % DRUM.length;
  const steps: string[] = [];
  for (let k = Math.min(distance - 1, 3); k >= 1; k--) steps.push(DRUM[(b - k + DRUM.length) % DRUM.length]);
  steps.push(to);
  return steps;
}

interface FlapState {
  cur: string;
  prev: string;
  gen: number;
  half: number; // ms each half of the current turn takes; 0 = no turn shown
}

export const Flap = memo(function Flap({ ch, delay = 0, reduced }: { ch: string; delay?: number; reduced: boolean }) {
  const [state, setState] = useState<FlapState>({ cur: ch, prev: ch, gen: 0, half: 0 });
  const shown = useRef(ch);
  useEffect(() => {
    if (ch === shown.current) return;
    if (reduced) {
      shown.current = ch;
      setState((s) => ({ cur: ch, prev: ch, gen: s.gen + 1, half: 0 }));
      return;
    }
    const steps = path(shown.current, ch);
    const timers: number[] = [];
    let at = delay;
    steps.forEach((next, i) => {
      const half = i === steps.length - 1 ? 150 : 55;
      timers.push(
        window.setTimeout(() => {
          shown.current = next;
          setState((s) => ({ prev: s.cur, cur: next, gen: s.gen + 1, half }));
        }, at),
      );
      at += half * 2;
    });
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [ch, delay, reduced]);

  const { cur, prev, gen, half } = state;
  const turning = gen > 0 && half > 0;
  return (
    <span className="fl" aria-hidden="true">
      <i className="t">
        <b>{show(cur)}</b>
      </i>
      <i className="b">
        <b>{show(turning ? prev : cur)}</b>
      </i>
      {turning && (
        <>
          <i key={`t${gen}`} className="t fx" style={{ animationDuration: `${half}ms` }}>
            <b>{show(prev)}</b>
          </i>
          <i key={`b${gen}`} className="b fx" style={{ animationDuration: `${half}ms`, animationDelay: `${half}ms` }}>
            <b>{show(cur)}</b>
          </i>
        </>
      )}
    </span>
  );
});

interface FlapsProps {
  text: string;
  length: number;
  /** ms before the first flap turns, and between neighbours */
  base?: number;
  step?: number;
  reduced: boolean;
  className?: string;
  /** fit: the row takes its container's width and the flaps shrink to fit (never wider than `max` px) */
  fit?: { max: number; gap: number };
  style?: CSSProperties;
}

/** A row of flaps showing `text` in capitals, padded with blanks to `length` (never cut: longer text gets more flaps). */
export function Flaps({ text, length, base = 0, step = 30, reduced, className = '', fit, style }: FlapsProps) {
  const up = text.toLocaleUpperCase('en');
  const count = Math.max(length, [...up].length);
  const chars = [...up.padEnd(count, ' ')];
  const fitStyle = fit ? ({ '--n': count, '--max': `${fit.max}px`, '--gap': `${fit.gap}px` } as CSSProperties) : undefined;
  return (
    <span className={`flaps ${fit ? 'fit' : ''} ${className}`} aria-hidden="true" style={{ ...fitStyle, ...style }}>
      {chars.map((ch, i) => (
        <Flap key={i} ch={ch} delay={base + i * step} reduced={reduced} />
      ))}
    </span>
  );
}
