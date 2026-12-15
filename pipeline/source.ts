// Finds and fetches the official GTFS feed (opentransportdata.swiss, no key needed).
//
// The dataset permalink redirects to a file whose name carries the feed's date
// (gtfs_fp2026_20260916.zip), so "has it changed?" is answered by one small request: compare that
// name with the cached one and only download a new feed when it differs.

import { createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const CACHE_DIR = join(import.meta.dirname, '.cache');

export interface Feed {
  zipPath: string;
  name: string; // e.g. "gtfs_fp2026_20260916"
  downloaded: boolean;
}

export function feedFromFile(zipPath: string): Feed {
  return { zipPath, name: basename(zipPath, '.zip'), downloaded: false };
}

/**
 * The Swiss timetable year a day belongs to. Each year's timetable starts on the Sunday after the
 * second Saturday of December (14 Dec 2025, 13 Dec 2026) and is its own dataset, so from that day
 * the next year's feed is the one to use. The calendar year was used until 2026-12-15, which kept
 * publishing the 2026 feed (valid only to 17 Dec) after the change.
 */
export function timetableYear(date = new Date()): number {
  const year = date.getUTCFullYear();
  const firstSaturday = 1 + ((6 - new Date(Date.UTC(year, 11, 1)).getUTCDay() + 7) % 7);
  const change = Date.UTC(year, 11, firstSaturday + 8);
  return date.getTime() >= change ? year + 1 : year;
}

export async function fetchLatestFeed(year = timetableYear()): Promise<Feed> {
  const permalink = `https://data.opentransportdata.swiss/en/dataset/timetable-${year}-gtfs2020/permalink`;
  const redirect = await fetch(permalink, { redirect: 'manual', signal: AbortSignal.timeout(30_000) });
  const location = redirect.headers.get('location');
  if (!location) throw new Error(`No redirect from ${permalink} (HTTP ${redirect.status})`);
  const name = basename(new URL(location).pathname, '.zip');

  mkdirSync(CACHE_DIR, { recursive: true });
  const zipPath = join(CACHE_DIR, `${name}.zip`);
  if (existsSync(zipPath)) return { zipPath, name, downloaded: false };

  const response = await fetch(location, { signal: AbortSignal.timeout(20 * 60_000) });
  if (!response.ok || !response.body) throw new Error(`Download failed: HTTP ${response.status}`);
  const partial = `${zipPath}.part`;
  await pipeline(Readable.fromWeb(response.body as import('node:stream/web').ReadableStream), createWriteStream(partial));
  renameSync(partial, zipPath);

  // Feeds are large and replaced twice a week: keep only the newest.
  for (const file of readdirSync(CACHE_DIR)) {
    if (file.startsWith('gtfs_') && file.endsWith('.zip') && file !== `${name}.zip`) rmSync(join(CACHE_DIR, file));
  }
  return { zipPath, name, downloaded: true };
}

// Germany's open timetable (DELFI's national data as GTFS, published by gtfs.de, CC BY 4.0): local
// transport, boats included, for about the next 30 days, replaced every few days. Used only for
// German boats the Swiss feed lacks (see pipeline/german.ts). The file name never changes, so its
// Last-Modified date is the version.
const GERMAN_FEED_URL = 'https://download.gtfs.de/germany/nv_free/latest.zip';

export async function fetchGermanFeed(): Promise<Feed> {
  const head = await fetch(GERMAN_FEED_URL, { method: 'HEAD', signal: AbortSignal.timeout(30_000) });
  const modified = head.headers.get('last-modified');
  if (!head.ok || !modified) throw new Error(`No Last-Modified from ${GERMAN_FEED_URL} (HTTP ${head.status})`);
  const name = `de_nv_free_${new Date(modified).toISOString().slice(0, 16).replace(/\D/g, '')}`;

  mkdirSync(CACHE_DIR, { recursive: true });
  const zipPath = join(CACHE_DIR, `${name}.zip`);
  if (existsSync(zipPath)) return { zipPath, name, downloaded: false };

  const response = await fetch(GERMAN_FEED_URL, { signal: AbortSignal.timeout(20 * 60_000) });
  if (!response.ok || !response.body) throw new Error(`Download failed: HTTP ${response.status}`);
  const partial = `${zipPath}.part`;
  await pipeline(Readable.fromWeb(response.body as import('node:stream/web').ReadableStream), createWriteStream(partial));
  renameSync(partial, zipPath);
  for (const file of readdirSync(CACHE_DIR)) {
    if (file.startsWith('de_nv_free_') && file !== `${name}.zip`) rmSync(join(CACHE_DIR, file));
  }
  return { zipPath, name, downloaded: true };
}
