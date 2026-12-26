// The way a boat takes between two piers, through the water of the lake's OpenStreetMap mask (the
// same mask the kit draws the lake with), so no line on the map ever crosses land. A port of the
// router in public/hero/relief-map.js: A* on a half-size grid that keeps a little away from the
// shore, then smoothed. Coordinates are the mask frame's pixels (0..W, 0..H).
export type Pt = [number, number];

export interface Water {
  W: number;
  H: number;
  way: (a: Pt, b: Pt) => Pt[];
}

const G = 2; // grid cell, in frame pixels

export function loadWater(maskUrl: string): Promise<Water | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        const W = img.naturalWidth;
        const H = img.naturalHeight;
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0);
        resolve(makeWater(ctx.getImageData(0, 0, W, H).data, W, H));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = maskUrl;
  });
}

function makeWater(mask: Uint8ClampedArray, W: number, H: number): Water {
  const gw = Math.ceil(W / G);
  const gh = Math.ceil(H / G);
  const water = new Uint8Array(gw * gh);
  const shore = new Uint8Array(gw * gh).fill(255);
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) water[y * gw + x] = mask[(Math.min(H - 1, y * G) * W + Math.min(W - 1, x * G)) * 4] >= 128 ? 1 : 0;
  // Distance to the shore (up to 5 cells), so routes keep off it where the lake is wide enough.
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

  const way = (a: Pt, b: Pt): Pt[] => {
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
    let pts: Pt[] = [a, ...cells.filter((_, i) => i % 6 === 0 && i > 0 && i < cells.length - 1), b];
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
    return pts.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  };

  return { W, H, way };
}

// ---- Polyline helpers ----------------------------------------------------------------------------

export function lengthOf(pts: Pt[]): number {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}

/** The point a fraction f (0..1) of the way along a polyline. */
export function along(pts: Pt[], f: number): Pt {
  if (pts.length < 2) return pts[0];
  const total = lengthOf(pts);
  let target = Math.max(0, Math.min(1, f)) * total;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (target <= seg || i === pts.length - 1) {
      const u = seg ? Math.min(1, target / seg) : 0;
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u];
    }
    target -= seg;
  }
  return pts[pts.length - 1];
}

export const pathD = (pts: Pt[]) => (pts.length ? 'M' + pts.map(([x, y]) => `${x},${y}`).join(' L') : '');
