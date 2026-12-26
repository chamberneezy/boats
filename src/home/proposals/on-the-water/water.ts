// The lake's water, from its OpenStreetMap mask (the relief files the kit's useLakeShape reads):
// a grid of water cells to find each leg's way through the water (so no boat crosses land), the
// box the water fills (to frame the map tightly), and a ready-drawn picture of the water with its
// shoreline in the colours asked for. The way-finding is the Home map demo's (public/hero/relief-map.js),
// ported: A* on a half-size grid, kept off the shore, then smoothed.
import { useEffect, useState } from 'react';
import { loadLakeShape, project, type LakeShape } from '../kit';

export interface Water {
  shape: LakeShape;
  W: number;
  H: number;
  /** The part of the frame worth showing: all the water plus a margin, in mask pixels. */
  box: Box;
  /** The box around the stretches of water the given points lie on (the lake itself, not its neighbours). */
  frame: (points: Pt[]) => Box;
  /** Relief shading of the land (from the elevation file), at half the mask's size, or null. */
  relief: HTMLCanvasElement | null;
  isWater: (x: number, y: number) => boolean;
  data: Uint8ClampedArray;
  way: (a: Pt, b: Pt) => Pt[] | null;
}

export type Pt = [number, number];
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const waters = new Map<string, Promise<Water | null>>();

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

async function build(lakeId: string): Promise<Water | null> {
  const shape = await loadLakeShape(lakeId);
  if (!shape) return null;
  const image = await loadImage(shape.maskUrl);
  if (!image) return null;
  const W = image.naturalWidth;
  const H = image.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0);
  const data = ctx.getImageData(0, 0, W, H).data;
  const isWater = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && data[(y * W + x) * 4] >= 128;

  // The water's box, with a margin.
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (data[(y * W + x) * 4] >= 128) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  if (x1 <= x0) return null;
  const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.035);
  const box: Box = { x: Math.max(0, x0 - pad), y: Math.max(0, y0 - pad), w: 0, h: 0 };
  box.w = Math.min(W, x1 + pad) - box.x;
  box.h = Math.min(H, y1 + pad) - box.y;

  // ── the way between two points through the water, on a half-size grid ──
  const G = 2, gw = Math.ceil(W / G), gh = Math.ceil(H / G);
  const water = new Uint8Array(gw * gh);
  const shore = new Uint8Array(gw * gh).fill(255);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) water[y * gw + x] = data[(Math.min(H - 1, y * G) * W + Math.min(W - 1, x * G)) * 4] >= 128 ? 1 : 0;
  {
    let ring: number[] = [];
    for (let k = 0; k < water.length; k++) if (!water[k]) {
      shore[k] = 0;
      ring.push(k);
    }
    for (let d = 1; d <= 5 && ring.length; d++) {
      const next: number[] = [];
      for (const k of ring) {
        const x = k % gw, y = (k - x) / gw;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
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
  }
  const cost = new Float64Array(gw * gh), prev = new Int32Array(gw * gh), stamp = new Uint32Array(gw * gh);
  let round = 0, hk = new Float64Array(1 << 14), hc = new Int32Array(1 << 14), hn = 0;
  const push = (key: number, cell: number) => {
    if (hn === hk.length) {
      const k = new Float64Array(hn * 2), c = new Int32Array(hn * 2);
      k.set(hk);
      c.set(hc);
      hk = k;
      hc = c;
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
    const cell = hc[0], key = hk[--hn], last = hc[hn];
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
    const cx = Math.round(px / G), cy = Math.round(py / G);
    let best = -1, bd = 1e9;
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
  const way = (a: Pt, b: Pt): Pt[] | null => {
    const start = nearestWater(a[0], a[1]), goal = nearestWater(b[0], b[1]);
    if (start < 0 || goal < 0) return null;
    const tx = goal % gw, ty = (goal - tx) / gw;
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
      const x = k % gw, y = (k - x) / gw;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = x + dx, ny = y + dy;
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
    if (!found) return null;
    const cells: Pt[] = [];
    for (let k = goal; k >= 0; k = prev[k]) cells.push([(k % gw) * G, Math.floor(k / gw) * G]);
    cells.reverse();
    let pts: Pt[] = [a, ...cells.filter((_, i) => i % 5 === 0 && i > 0 && i < cells.length - 1), b];
    for (let pass = 0; pass < 2 && pts.length > 2; pass++) {
      const out: Pt[] = [pts[0]];
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        out.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
      }
      out.push(pts[pts.length - 1]);
      pts = out;
    }
    return pts;
  };

  // Stretches of water (connected cells) and the box of each, so the map can frame the lake alone.
  const comp = new Int32Array(gw * gh).fill(-1);
  const compBox: [number, number, number, number][] = [];
  for (let k0 = 0; k0 < water.length; k0++) {
    if (!water[k0] || comp[k0] >= 0) continue;
    const c = compBox.length;
    const b: [number, number, number, number] = [gw, gh, 0, 0];
    const stack = [k0];
    comp[k0] = c;
    while (stack.length) {
      const k = stack.pop()!;
      const x = k % gw, y = (k - x) / gw;
      if (x < b[0]) b[0] = x;
      if (y < b[1]) b[1] = y;
      if (x > b[2]) b[2] = x;
      if (y > b[3]) b[3] = y;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const j = ny * gw + nx;
        if (water[j] && comp[j] < 0) {
          comp[j] = c;
          stack.push(j);
        }
      }
    }
    compBox.push(b);
  }
  const frame = (points: Pt[]): Box => {
    const used = new Set<number>();
    for (const p of points) {
      const k = nearestWater(p[0], p[1]);
      if (k >= 0) used.add(comp[k]);
    }
    if (!used.size) return box;
    let bx0 = W, by0 = H, bx1 = 0, by1 = 0;
    for (const c of used) {
      const b = compBox[c];
      bx0 = Math.min(bx0, b[0] * G);
      by0 = Math.min(by0, b[1] * G);
      bx1 = Math.max(bx1, b[2] * G + G);
      by1 = Math.max(by1, b[3] * G + G);
    }
    for (const p of points) {
      bx0 = Math.min(bx0, p[0]);
      by0 = Math.min(by0, p[1]);
      bx1 = Math.max(bx1, p[0]);
      by1 = Math.max(by1, p[1]);
    }
    const m = Math.round(Math.max(bx1 - bx0, by1 - by0) * 0.04);
    const x = Math.max(0, Math.floor(bx0 - m)), y = Math.max(0, Math.floor(by0 - m));
    return { x, y, w: Math.min(W, Math.ceil(bx1 + m)) - x, h: Math.min(H, Math.ceil(by1 + m)) - y };
  };

  const relief = await reliefOf(shape, W, H);

  return { shape, W, H, box, frame, relief, isWater, data, way };
}

// Hill shading from the lake's elevation file (Mapzen terrain, terrarium encoding), lit from the
// north-west, as the dark map's land. Same origin, already used by the 3D hero.
async function reliefOf(shape: LakeShape, W: number, H: number): Promise<HTMLCanvasElement | null> {
  const image = await loadImage(shape.maskUrl.replace(/-mask\.png$/, '-dem-half.png'));
  if (!image) return null;
  const DW = image.naturalWidth, DH = image.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = DW;
  canvas.height = DH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0);
  const px = ctx.getImageData(0, 0, DW, DH);
  const d = px.data;
  const elev = new Float32Array(DW * DH);
  for (let k = 0; k < DW * DH; k++) elev[k] = d[k * 4] * 256 + d[k * 4 + 1] + d[k * 4 + 2] / 256 - 32768;
  // metres per DEM pixel, from the frame's zoom at the lake's latitude
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (shape.y0 + H / 2)) / (256 * 2 ** shape.z)))) * 180) / Math.PI;
  const cell = ((40075016.686 * Math.cos((lat * Math.PI) / 180)) / (256 * 2 ** shape.z)) * (W / DW);
  const az = (315 * Math.PI) / 180, alt = (40 * Math.PI) / 180;
  const lx = Math.sin(az) * Math.cos(alt), ly = -Math.cos(az) * Math.cos(alt), lz = Math.sin(alt);
  const at = (x: number, y: number) => elev[Math.min(DH - 1, Math.max(0, y)) * DW + Math.min(DW - 1, Math.max(0, x))];
  // land: Deep Lake, lighter on slopes facing the light, darker away from it
  const base = [22, 56, 74];
  for (let y = 0; y < DH; y++) {
    for (let x = 0; x < DW; x++) {
      const dzdx = (at(x + 1, y) - at(x - 1, y)) / (2 * cell);
      const dzdy = (at(x, y + 1) - at(x, y - 1)) / (2 * cell);
      const n = Math.hypot(dzdx, dzdy, 1);
      const shade = (-dzdx * lx - dzdy * ly + lz) / n; // 0..1
      const k = (shade - lz) * 1.35; // flat land = 0
      const o = (y * DW + x) * 4;
      const lift = k > 0 ? k * 0.5 : k * 0.55;
      for (let c = 0; c < 3; c++) d[o + c] = Math.max(0, Math.min(255, Math.round(lift > 0 ? base[c] + (242 - base[c]) * lift * 0.32 : base[c] * (1 + lift))));
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(px, 0, 0);
  return canvas;
}

export function loadWater(lakeId: string): Promise<Water | null> {
  let promise = waters.get(lakeId);
  if (!promise) {
    promise = build(lakeId).catch(() => null);
    waters.set(lakeId, promise);
  }
  return promise;
}

/** The lake's water, or null while loading (and if it cannot be read). */
export function useWater(lakeId: string): Water | null {
  const [water, setWater] = useState<Water | null>(null);
  useEffect(() => {
    let live = true;
    void loadWater(lakeId).then((w) => live && setWater(w));
    return () => {
      live = false;
    };
  }, [lakeId]);
  return water;
}

/** A pier's place on the mask, in mask pixels. */
export const pierPoint = (water: Water, lat: number, lon: number): Pt => {
  const p = project(water.shape, lat, lon);
  return [p.x * water.W, p.y * water.H];
};

/** The water drawn once at mask size: flat water and a thin shoreline, cut to the box. */
export function waterPicture(water: Water, box: Box, fill: [number, number, number], edge: [number, number, number, number], land: boolean): HTMLCanvasElement {
  const { W, data } = water;
  const canvas = document.createElement('canvas');
  canvas.width = box.w;
  canvas.height = box.h;
  const ctx = canvas.getContext('2d')!;
  const sheet = document.createElement('canvas');
  sheet.width = box.w;
  sheet.height = box.h;
  const sctx = sheet.getContext('2d')!;
  const out = sctx.createImageData(box.w, box.h);
  const wet = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < water.H && data[(y * W + x) * 4] >= 128;
  for (let y = 0; y < box.h; y++) {
    for (let x = 0; x < box.w; x++) {
      const mx = x + box.x, my = y + box.y;
      if (!wet(mx, my)) continue;
      const o = (y * box.w + x) * 4;
      const isEdge = !wet(mx - 1, my) || !wet(mx + 1, my) || !wet(mx, my - 1) || !wet(mx, my + 1);
      if (isEdge) {
        const a = edge[3];
        out.data[o] = Math.round(edge[0] * a + fill[0] * (1 - a));
        out.data[o + 1] = Math.round(edge[1] * a + fill[1] * (1 - a));
        out.data[o + 2] = Math.round(edge[2] * a + fill[2] * (1 - a));
      } else {
        out.data[o] = fill[0];
        out.data[o + 1] = fill[1];
        out.data[o + 2] = fill[2];
      }
      out.data[o + 3] = 255;
    }
  }
  sctx.putImageData(out, 0, 0);
  if (land && water.relief) {
    const r = water.relief;
    const sx = r.width / W;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(r, box.x * sx, box.y * sx, box.w * sx, box.h * sx, 0, 0, box.w, box.h);
  }
  ctx.drawImage(sheet, 0, 0);
  return canvas;
}
