// The lake drawn on a canvas: the true water (OpenStreetMap mask) with its shoreline, every leg
// the day's boats take (through the water), the piers, and each boat at the played-back minute.
// Draws only when the minute, the size or the selection changes, and only while on screen.
import { useEffect, useRef, useState } from 'react';
import type { Clock } from './clock';
import { useOnScreen } from './clock';
import { boatAt, pointOn, type Geometry, type Played } from './model';
import type { Box, Pt, Water } from './water';
import { waterPicture } from './water';

type Theme = 'dark' | 'light';

const THEMES = {
  dark: { water: [31, 76, 99] as [number, number, number], edge: [242, 240, 233, 0.34] as [number, number, number, number] },
  light: { water: [201, 221, 227] as [number, number, number], edge: [74, 144, 164, 0.95] as [number, number, number, number] },
};

const pictures = new WeakMap<Water, Map<string, HTMLCanvasElement>>();
function pictureOf(water: Water, box: Box, theme: Theme) {
  let entry = pictures.get(water);
  if (!entry) pictures.set(water, (entry = new Map()));
  const key = `${theme}:${box.x},${box.y},${box.w},${box.h}`;
  let picture = entry.get(key);
  if (!picture) entry.set(key, (picture = waterPicture(water, box, THEMES[theme].water, THEMES[theme].edge, theme === 'dark')));
  return picture;
}

interface Props {
  water: Water;
  geometry: Geometry | null;
  played: Played | null;
  clock: Clock;
  theme?: Theme;
  labels?: boolean;
  selected?: string | null;
  onSelect?: (tripId: string | null) => void;
  label: string;
  className?: string;
}

interface Placed {
  id: string;
  x: number;
  y: number;
}

export function LakeMap({ water, geometry, played, clock, theme = 'dark', labels = false, selected = null, onSelect, label, className = '' }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<{ w: number; h: number; dpr: number } | null>(null);
  const [fontsReady, setFontsReady] = useState(false);
  const onScreen = useOnScreen(box, '120px');
  const placed = useRef<Placed[]>([]);
  const [hover, setHover] = useState(false);
  const frame = geometry?.box ?? water.box;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setSize({ w: Math.round(r.width), h: Math.round(r.height), dpr: Math.min(2, window.devicePixelRatio || 1) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let live = true;
    void document.fonts?.ready.then(() => live && setFontsReady(true));
    return () => {
      live = false;
    };
  }, []);

  // The still part: water, legs, piers, names. Redrawn when the size, day or ways change.
  const still = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!size) return;
    const { w, h, dpr } = size;
    const layer = (still.current ??= document.createElement('canvas'));
    layer.width = w * dpr;
    layer.height = h * dpr;
    const ctx = layer.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(pictureOf(water, frame, theme), 0, 0, w, h);
    const s = w / frame.w;
    const u = Math.max(0.62, Math.min(1.15, w / 1000));
    const at = (p: Pt): Pt => [(p[0] - frame.x) * s, (p[1] - frame.y) * s];
    if (!geometry || !played) return;

    if (theme === 'dark') {
      // Every leg of the day, faint.
      const seen = new Set<string>();
      ctx.strokeStyle = 'rgba(242,240,233,0.1)';
      ctx.lineWidth = 1.3 * u;
      ctx.lineJoin = 'round';
      for (const trip of played.trips)
        for (let i = 0; i + 1 < trip.calls.length; i++) {
          const a = trip.calls[i].stopId, b = trip.calls[i + 1].stopId;
          const key = a < b ? `${a}|${b}` : `${b}|${a}`;
          if (a === b || seen.has(key)) continue;
          seen.add(key);
          const way = geometry.way(a, b);
          if (!way) continue;
          ctx.beginPath();
          way.pts.forEach((p, k) => {
            const [x, y] = at(p);
            if (k) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
          });
          ctx.stroke();
        }
    }
    // Piers.
    ctx.fillStyle = theme === 'dark' ? '#8FC3D3' : '#4A90A4';
    for (const id of played.stops.keys()) {
      const p = geometry.points.get(id);
      if (!p) continue;
      const [x, y] = at(p);
      ctx.beginPath();
      ctx.arc(x, y, (theme === 'dark' ? 2.8 : 2) * u, 0, Math.PI * 2);
      ctx.fill();
    }
    // Names of the busiest piers, where they fit.
    if (labels && theme === 'dark') {
      const small = w < 560;
      const fontSize = small ? 11.5 : Math.round(12 + 2 * u);
      ctx.font = `500 ${fontSize}px Kanit, sans-serif`;
      ctx.textBaseline = 'middle';
      const taken: [number, number, number, number][] = [];
      for (const id of played.stops.keys()) {
        const p = geometry.points.get(id);
        if (!p) continue;
        const [x, y] = at(p);
        taken.push([x - 3, y - 3, x + 3, y + 3]);
      }
      const ranked = [...played.callsAt.entries()].sort((a, b) => b[1] - a[1]).slice(0, small ? 8 : 16);
      for (const [id] of ranked) {
        const p = geometry.points.get(id);
        const stop = played.stops.get(id);
        if (!p || !stop) continue;
        const [x, y] = at(p);
        const tw = ctx.measureText(stop.name).width;
        const gap = 7 * u + 2;
        const options: [number, number, CanvasTextAlign][] = [
          [x + gap, y, 'left'],
          [x - gap, y, 'right'],
          [x, y - gap - fontSize / 2, 'center'],
          [x, y + gap + fontSize / 2, 'center'],
        ];
        for (const [lx, ly, align] of options) {
          const left = align === 'left' ? lx : align === 'right' ? lx - tw : lx - tw / 2;
          const rect: [number, number, number, number] = [left - 2, ly - fontSize / 2 - 2, left + tw + 2, ly + fontSize / 2 + 2];
          if (rect[0] < 2 || rect[2] > w - 2 || rect[1] < 2 || rect[3] > h - 2) continue;
          if (taken.some((r) => r[0] < rect[2] && rect[0] < r[2] && r[1] < rect[3] && rect[1] < r[3])) continue;
          taken.push(rect);
          ctx.textAlign = align;
          ctx.fillStyle = 'rgba(22,56,74,0.55)';
          ctx.fillText(stop.name, lx + 0.6, ly + 0.8);
          ctx.fillStyle = 'rgba(242,240,233,0.84)';
          ctx.fillText(stop.name, lx, ly);
          break;
        }
      }
    }
  }, [size, water, geometry, frame, played, theme, labels, fontsReady]);

  // The moving part, drawn on top whenever the minute changes.
  const pending = useRef(0);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  useEffect(() => {
    if (!size || !onScreen) return;
    const el = canvas.current;
    if (!el) return;
    const { w, h, dpr } = size;
    el.width = w * dpr;
    el.height = h * dpr;
    const ctx = el.getContext('2d')!;
    const s = w / frame.w;
    const u = Math.max(0.62, Math.min(1.15, w / 1000));
    const at = (p: Pt): Pt => [(p[0] - frame.x) * s, (p[1] - frame.y) * s];

    const draw = () => {
      pending.current = 0;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, el.width, el.height);
      if (still.current) ctx.drawImage(still.current, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      placed.current = [];
      if (!geometry || !played) return;
      const t = clock.t;
      const dark = theme === 'dark';
      const chosen = selectedRef.current ? played.trips.find((trip) => trip.id === selectedRef.current) : undefined;

      // The chosen trip's whole way.
      if (chosen && dark) {
        ctx.strokeStyle = 'rgba(143,195,211,0.9)';
        ctx.lineWidth = 2.6 * u;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        for (let i = 0; i + 1 < chosen.calls.length; i++) {
          const way = geometry.way(chosen.calls[i].stopId, chosen.calls[i + 1].stopId);
          if (!way) continue;
          ctx.beginPath();
          way.pts.forEach((p, k) => {
            const [x, y] = at(p);
            if (k) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
          });
          ctx.stroke();
        }
        ctx.fillStyle = '#F2F0E9';
        for (const call of chosen.calls) {
          const p = geometry.points.get(call.stopId);
          if (!p) continue;
          const [x, y] = at(p);
          ctx.beginPath();
          ctx.arc(x, y, 3.6 * u, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // A ring at each pier a boat has just left.
      if (dark) {
        ctx.strokeStyle = '#8FC3D3';
        ctx.lineWidth = 2 * u;
        for (const dep of played.deps) {
          if (dep.t > t) break;
          const k = (t - dep.t) / 4;
          if (k < 0 || k >= 1) continue;
          const p = geometry.points.get(dep.stopId);
          if (!p) continue;
          const [x, y] = at(p);
          ctx.globalAlpha = 0.8 * (1 - k);
          ctx.beginPath();
          ctx.arc(x, y, (4 + 16 * k) * u, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Boats, with the leg behind them.
      for (const trip of played.trips) {
        const boat = boatAt(trip, t, geometry);
        if (!boat) continue;
        const [x, y] = at(boat.p);
        const isChosen = chosen?.id === trip.id;
        if (boat.moving && dark) {
          const way = geometry.way(trip.calls[boat.leg].stopId, trip.calls[boat.leg + 1].stopId);
          if (way) {
            const { i } = pointOn(way, boat.f);
            ctx.strokeStyle = 'rgba(242,240,233,0.38)';
            ctx.lineWidth = 2.2 * u;
            ctx.lineCap = 'round';
            ctx.beginPath();
            for (let k = 0; k < i; k++) {
              const [px, py] = at(way.pts[k]);
              if (k) ctx.lineTo(px, py);
              else ctx.moveTo(px, py);
            }
            ctx.lineTo(x, y);
            ctx.stroke();
          }
        }
        if (dark) {
          ctx.fillStyle = 'rgba(242,240,233,0.14)';
          ctx.beginPath();
          ctx.arc(x, y, (isChosen ? 22 : 16) * u, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = boat.moving ? '#F2F0E9' : 'rgba(242,240,233,0.62)';
          ctx.beginPath();
          ctx.arc(x, y, (isChosen ? 8 : 6.4) * u, 0, Math.PI * 2);
          ctx.fill();
          if (trip.category === 'BAV') {
            ctx.strokeStyle = '#8FC3D3';
            ctx.lineWidth = 2 * u;
            ctx.beginPath();
            ctx.arc(x, y, (isChosen ? 11.5 : 10) * u, 0, Math.PI * 2);
            ctx.stroke();
          }
          if (isChosen) {
            ctx.strokeStyle = '#F2F0E9';
            ctx.lineWidth = 1.6 * u;
            ctx.beginPath();
            ctx.arc(x, y, 24 * u, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = '#16384A';
          ctx.beginPath();
          ctx.arc(x, y, 5.2 * Math.max(1, u), 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F2F0E9';
          ctx.beginPath();
          ctx.arc(x, y, 2.1 * Math.max(1, u), 0, Math.PI * 2);
          ctx.fill();
        }
        placed.current.push({ id: trip.id, x, y });
      }
    };
    const schedule = () => {
      if (!pending.current) pending.current = requestAnimationFrame(draw);
    };
    draw();
    const off = clock.subscribe(schedule);
    return () => {
      off();
      cancelAnimationFrame(pending.current);
      pending.current = 0;
    };
  }, [size, onScreen, water, geometry, frame, played, theme, clock, selected, labels, fontsReady]);

  const nearest = (event: React.PointerEvent | React.MouseEvent) => {
    const rect = canvas.current!.getBoundingClientRect();
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    let best: Placed | null = null;
    let bd = 26 * 26;
    for (const boat of placed.current) {
      const d = (boat.x - x) ** 2 + (boat.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = boat;
      }
    }
    return best;
  };

  return (
    <div ref={box} className={`pp-on-the-water-map ${className}`} style={{ aspectRatio: `${frame.w} / ${frame.h}` }}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        style={{ cursor: hover ? 'pointer' : 'default' }}
        onClick={onSelect ? (event) => onSelect(nearest(event)?.id ?? null) : undefined}
        onPointerMove={onSelect ? (event) => event.pointerType === 'mouse' && setHover(Boolean(nearest(event))) : undefined}
        onPointerLeave={() => setHover(false)}
      />
    </div>
  );
}
