// Cropping a lake's frame to its piers, for the shape cards and the Lake Lucerne day map.
import type { CSSProperties } from 'react';
import { lakeMaskStyle, type LakeShape } from '../proposals/kit';

export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The part of the shape's frame around these points (0..1 of the frame), with a margin, so the water fills the card. */
export function cropTo(shape: LakeShape, points: { x: number; y: number }[]): Crop {
  if (points.length < 2) return { x: 0, y: 0, w: shape.W, h: shape.H };
  const xs = points.map((p) => p.x * shape.W);
  const ys = points.map((p) => p.y * shape.H);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = Math.max(x1 - x0, y1 - y0) * 0.1 + 16;
  const cx = Math.max(0, x0 - pad);
  const cy = Math.max(0, y0 - pad);
  return { x: cx, y: cy, w: Math.min(shape.W, x1 + pad) - cx, h: Math.min(shape.H, y1 + pad) - cy };
}

/** A frame position (0..1) as a position in the crop (0..1). */
export const inCrop = (shape: LakeShape, crop: Crop, p: { x: number; y: number }) => ({ x: (p.x * shape.W - crop.x) / crop.w, y: (p.y * shape.H - crop.y) / crop.h });

/** The water element's style for a cropped frame. */
export const waterStyle = (shape: LakeShape, crop: Crop): CSSProperties => ({
  ...lakeMaskStyle(shape),
  inset: 'auto',
  left: `${(-crop.x / crop.w) * 100}%`,
  top: `${(-crop.y / crop.h) * 100}%`,
  width: `${(shape.W / crop.w) * 100}%`,
  height: `${(shape.H / crop.h) * 100}%`,
});
