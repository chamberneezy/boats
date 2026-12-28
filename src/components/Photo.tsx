import type { ImgHTMLAttributes } from 'react';
import AVIF from '../data/avifPhotos.json';

// A photo with its AVIF copies (scripts/make-photos.mjs) offered first and the JPEG as the fallback.
// `src` stays the JPEG path the page already used; the AVIF widths come from avifPhotos.json, so a
// photo without copies is just an <img>. The <picture> has display: contents, so the <img> keeps
// its place in the layout and every class or CSS rule that styled it still applies.
const BASE = import.meta.env.BASE_URL;
const SETS = AVIF as Record<string, { base: string; widths: number[] }>;

function keyOf(src: string): string | null {
  const path = src.startsWith(BASE) ? src.slice(BASE.length) : src.replace(/^\//, '');
  const m = /^lakes\/(?:full\/)?(lake-[a-z]+(?:-dark)?)(?:-\d+)?\.jpg$/.exec(path) ?? /^(home)\/([a-z0-9-]+)\.jpg$/.exec(path);
  if (!m) return null;
  return m.length === 3 ? `home/${m[2]}` : `lakes/${m[1]}`;
}

export function avifSrcSet(src: string): string | null {
  const key = keyOf(src);
  const set = key ? SETS[key] : undefined;
  return set ? set.widths.map((w) => `${BASE}${set.base}-${w}.avif ${w}w`).join(', ') : null;
}

type PhotoProps = ImgHTMLAttributes<HTMLImageElement> & { src: string; sizes?: string };

/** `sizes` is the photo's rendered width (default: the full viewport). */
export function Photo({ src, sizes = '100vw', alt = '', ...img }: PhotoProps) {
  const srcSet = avifSrcSet(src);
  if (!srcSet) return <img src={src} alt={alt} {...img} />;
  return (
    <picture style={{ display: 'contents' }}>
      <source type="image/avif" srcSet={srcSet} sizes={sizes} />
      <img src={src} alt={alt} {...img} />
    </picture>
  );
}
