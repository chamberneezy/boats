// The way between two piers through the water of a lake's OpenStreetMap mask (the relief files'
// -mask.png: white is water), found in the browser on a half-size grid and kept away from the shore,
// the same approach as Home's map demo (public/hero/relief-map.js). Coordinates are the mask
// frame's pixels.
import { useEffect, useState } from 'react';
import type { LakeShape } from '../kit';

export type Pt = [number, number];

export interface Water {
  way(aKey: string, a: Pt, bKey: string, b: Pt): Pt[];
}

const G = 2; // grid cell, in frame pixels

function build(mask: Uint8ClampedArray, W: number, H: number): Water {
  const gw = Math.ceil(W / G);
  const gh = Math.ceil(H / G);
  const water = new Uint8Array(gw * gh);
  const shore = new Uint8Array(gw * gh).fill(255);
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) water[y * gw + x] = mask[(Math.min(H - 1, y * G) * W + Math.min(W - 1, x * G)) * 4] >= 128 ? 1 : 0;
  let ring: number[] = [];
  for (let k = 0; k < water.length; k++)
    if (!water[k]) {
      shore[k] = 0;
      ring.push(k);
    }
  for (let d = 1; d <= 5 && ring.length; d++) {
    const next: number[] = [];
    for (const k of ring) {
      const x = k % gw;
      const y = (k - x) / gw;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const j = ny * gw + nx;
        if (shore[j] > d) {
          shore[j] = d;
          next.push(j);
        }
      }
    }
    ring = next;
  }

  const cost = new Float64Array(gw * gh);
  const prev = new Int32Array(gw * gh);
  const stamp = new Uint32Array(gw * gh);
  let round = 0;
  let hk = new Float64Array(1 << 14);
  let hc = new Int32Array(1 << 14);
  let hn = 0;
  const push = (key: number, cell: number) => {
    if (hn === hk.length) {
      const k2 = new Float64Array(hn * 2);
      const c2 = new Int32Array(hn * 2);
      k2.set(hk);
      c2.set(hc);
      hk = k2;
      hc = c2;
    }
    let i = hn++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hk[p] <= key) break;
      hk[i] = hk[p];
      hc[i] = hc[p];
      i = p;
    }
    hk[i] = key;
    hc[i] = cell;
  };
  const pop = () => {
    const cell = hc[0];
    const key = hk[--hn];
    const last = hc[hn];
    let i = 0;
    for (;;) {
      let m = 2 * i + 1;
      if (m >= hn) break;
      if (m + 1 < hn && hk[m + 1] < hk[m]) m++;
      if (hk[m] >= key) break;
      hk[i] = hk[m];
      hc[i] = hc[m];
      i = m;
    }
    hk[i] = key;
    hc[i] = last;
    return cell;
  };
  const nearestWater = (px: number, py: number) => {
    const cx = Math.round(px / G);
    const cy = Math.round(py / G);
    let best = -1;
    let bd = 1e9;
    for (let y = Math.max(0, cy - 10); y <= Math.min(gh - 1, cy + 10); y++)
      for (let x = Math.max(0, cx - 10); x <= Math.min(gw - 1, cx + 10); x++)
        if (water[y * gw + x]) {
          const d = (x - cx) ** 2 + (y - cy) ** 2;
          if (d < bd) {
            bd = d;
            best = y * gw + x;
          }
        }
    return best;
  };

  function search(a: Pt, b: Pt): Pt[] {
    const straight: Pt[] = [a, b];
    const start = nearestWater(a[0], a[1]);
    const goal = nearestWater(b[0], b[1]);
    if (start < 0 || goal < 0) return straight;
    const tx = goal % gw;
    const ty = (goal - tx) / gw;
    round++;
    hn = 0;
    stamp[start] = round;
    cost[start] = 0;
    prev[start] = -1;
    push(0, start);
    let found = start === goal;
    while (hn && !found) {
      const k = pop();
      if (k === goal) {
        found = true;
        break;
      }
      const x = k % gw;
      const y = (k - x) / gw;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
          const j = ny * gw + nx;
          if (!water[j]) continue;
          const near = Math.max(0, 5 - shore[j]) / 5;
          const c = cost[k] + Math.hypot(dx, dy) * (1 + 4 * near * near);
          if (stamp[j] !== round || c < cost[j]) {
            stamp[j] = round;
            cost[j] = c;
            prev[j] = k;
            push(c + Math.hypot(tx - nx, ty - ny), j);
          }
        }
    }
    if (!found) return straight;
    const cells: Pt[] = [];
    for (let k = goal; k >= 0; k = prev[k]) cells.push([(k % gw) * G, Math.floor(k / gw) * G]);
    cells.reverse();
    let pts: Pt[] = [a, ...cells.filter((_, i) => i % 5 === 0 && i > 0 && i < cells.length - 1), b];
    for (let pass = 0; pass < 2 && pts.length > 2; pass++) {
      const out: Pt[] = [pts[0]];
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, ay] = pts[i];
        const [bx, by] = pts[i + 1];
        out.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
      }
      out.push(pts[pts.length - 1]);
      pts = out;
    }
    return pts;
  }

  const cache = new Map<string, Pt[]>();
  return {
    way(aKey, a, bKey, b) {
      const forward = aKey < bKey;
      const key = forward ? `${aKey}|${bKey}` : `${bKey}|${aKey}`;
      let pts = cache.get(key);
      if (!pts) {
        pts = forward ? search(a, b) : search(b, a);
        cache.set(key, pts);
      }
      return forward ? pts : [...pts].reverse();
    },
  };
}

interface Mask {
  data: Uint8ClampedArray;
  W: number;
  H: number;
}
const loaded = new Map<string, Promise<{ mask: Mask; water: Water } | null>>();

function loadWater(shape: LakeShape): Promise<{ mask: Mask; water: Water } | null> {
  let promise = loaded.get(shape.maskUrl);
  if (!promise) {
    promise = new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = shape.W;
          canvas.height = shape.H;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return resolve(null);
          ctx.drawImage(img, 0, 0, shape.W, shape.H);
          const data = ctx.getImageData(0, 0, shape.W, shape.H).data;
          resolve({ mask: { data, W: shape.W, H: shape.H }, water: build(data, shape.W, shape.H) });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = shape.maskUrl;
    });
    loaded.set(shape.maskUrl, promise);
  }
  return promise;
}

/** Only the water the piers lie on (the frame also holds the tip of a neighbouring lake): a local
 *  image, white where that water is, made by filling outwards from every pier. */
function lakeOnly({ data, W, H }: Mask, seeds: Pt[]): Promise<string | null> {
  const keep = new Uint8Array(W * H);
  const stack: number[] = [];
  const isWater = (i: number) => data[i * 4] >= 128;
  for (const [sx, sy] of seeds) {
    // the nearest water pixel to the pier, within 12 pixels
    let best = -1;
    let bd = 1e9;
    const cx = Math.round(sx);
    const cy = Math.round(sy);
    for (let y = Math.max(0, cy - 12); y <= Math.min(H - 1, cy + 12); y++)
      for (let x = Math.max(0, cx - 12); x <= Math.min(W - 1, cx + 12); x++) {
        const d = (x - cx) ** 2 + (y - cy) ** 2;
        if (d < bd && isWater(y * W + x)) {
          bd = d;
          best = y * W + x;
        }
      }
    if (best >= 0 && !keep[best]) {
      keep[best] = 1;
      stack.push(best);
    }
  }
  if (!stack.length) return Promise.resolve(null);
  const add = (j: number) => {
    if (!keep[j] && isWater(j)) {
      keep[j] = 1;
      stack.push(j);
    }
  };
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % W;
    if (x > 0) add(i - 1);
    if (x < W - 1) add(i + 1);
    if (i >= W) add(i - W);
    if (i < W * (H - 1)) add(i + W);
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);
  const out = ctx.createImageData(W, H);
  for (let i = 0; i < W * H; i++) {
    const v = keep[i] ? 255 : 0;
    out.data[i * 4] = v;
    out.data[i * 4 + 1] = v;
    out.data[i * 4 + 2] = v;
    out.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : null), 'image/png'));
}

/** The lake's water, ready for wayfinding, and an image of only the piers' water; null while
 *  loading. `failed` when the mask can't be read (lines are then drawn straight, the whole mask shown). */
export function useWater(shape: LakeShape | null, seeds: Pt[]): { water: Water | null; lakeUrl: string | null; failed: boolean } {
  const [state, setState] = useState<{ water: Water | null; lakeUrl: string | null; failed: boolean }>({ water: null, lakeUrl: null, failed: false });
  useEffect(() => {
    if (!shape || !seeds.length) return;
    let live = true;
    let url: string | null = null;
    void loadWater(shape).then(async (got) => {
      if (!got) {
        if (live) setState({ water: null, lakeUrl: null, failed: true });
        return;
      }
      url = await lakeOnly(got.mask, seeds);
      if (live) setState({ water: got.water, lakeUrl: url, failed: false });
      else if (url) URL.revokeObjectURL(url);
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [shape, seeds]);
  return state;
}
/** SVG path data through the points (a smooth polyline; the points are already rounded off). */
export const pathOf = (pts: Pt[]) => `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')}`;
export const lengthOf = (pts: Pt[]) => {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return len;
};
