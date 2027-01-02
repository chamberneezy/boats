// Gets a lake's timetable package into the app and answers searches from it.
//
// Loading: a copy kept on the device is used at once (so searches work offline and start fast);
// the small manifest is fetched in the background and the package is downloaded again only when its
// hash changed. With no copy and no network the loader gives up (null) and the caller falls back to
// the public API, which is the last resort.

import type { Connection } from '../types.ts';
import { connectedStops, createSearchIndex, findDepartures, findItineraries } from './search.ts';
import type { SearchIndex } from './search.ts';
import { toConnections, toUpcoming } from './toConnections.ts';
import type { UpcomingItem } from './toConnections.ts';
import { TIMETABLE_SCHEMA_VERSION } from './types.ts';
import type { TimetableManifest, TimetablePackage, TimetablePier } from './types.ts';
import { zurichNow } from './zurich.ts';
import { reportDataLoadFailed } from '../dataSourceMonitor.ts';

const DEFAULT_LAKE = 'lake-lucerne';
const FETCH_TIMEOUT_MS = 8000;
const RETRY_AFTER_FAILURE_MS = 60_000;

// Where the per-lake data packages are served from. Set `VITE_DATA_BASE_URL` (build-time) to a
// CDN/bucket base so devices read the packages from there; left unset it falls back to the
// site-relative `/data` path (used in dev and as a safety net). A trailing slash is enforced.
export const DATA_BASE_URL = (() => {
  const configured = import.meta.env.VITE_DATA_BASE_URL?.trim();
  const base = configured || `${import.meta.env.BASE_URL}data`;
  return base.endsWith('/') ? base : `${base}/`;
})();

interface Loaded {
  pkg: TimetablePackage;
  index: SearchIndex;
  sha256: string;
}

const loading = new Map<string, Promise<Loaded | null>>();
const storageKey = (lakeId: string) => `lacus_timetable_${lakeId}`;

function readStored(lakeId: string): Loaded | null {
  try {
    const raw = localStorage.getItem(storageKey(lakeId));
    if (!raw) return null;
    const { sha256, pkg } = JSON.parse(raw) as { sha256: string; pkg: TimetablePackage };
    return pkg?.schemaVersion === TIMETABLE_SCHEMA_VERSION ? { pkg, index: createSearchIndex(pkg), sha256 } : null;
  } catch {
    return null;
  }
}

function store(lakeId: string, loaded: Loaded): void {
  try {
    localStorage.setItem(storageKey(lakeId), JSON.stringify({ sha256: loaded.sha256, pkg: loaded.pkg }));
  } catch {
    // storage unavailable or full: it still works for this visit
  }
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return (await response.json()) as T;
}

// The newest package, or null when the copy we already have (`knownSha`) is current or the server
// speaks a newer format than this version of the app understands.
async function fetchLatest(lakeId: string, knownSha?: string): Promise<Loaded | null> {
  const base = `${DATA_BASE_URL}${lakeId}/`;
  const manifest = await fetchJson<TimetableManifest>(`${base}manifest.json`, { cache: 'no-cache' });
  if (manifest.schemaVersion !== TIMETABLE_SCHEMA_VERSION || manifest.timetable.sha256 === knownSha) return null;
  const pkg = await fetchJson<TimetablePackage>(`${base}${manifest.timetable.path}`);
  if (pkg.schemaVersion !== TIMETABLE_SCHEMA_VERSION) return null;
  return { pkg, index: createSearchIndex(pkg), sha256: manifest.timetable.sha256 };
}

export function getTimetable(lakeId = DEFAULT_LAKE): Promise<Loaded | null> {
  let promise = loading.get(lakeId);
  if (!promise) {
    promise = (async () => {
      const stored = readStored(lakeId);
      if (stored) {
        void fetchLatest(lakeId, stored.sha256)
          .then((latest) => {
            if (!latest) return;
            store(lakeId, latest);
            loading.set(lakeId, Promise.resolve(latest));
          })
          .catch(() => reportDataLoadFailed('package', lakeId));
        return stored;
      }
      try {
        const latest = await fetchLatest(lakeId);
        if (latest) store(lakeId, latest);
        return latest;
      } catch {
        reportDataLoadFailed('package', lakeId);
        return null;
      }
    })();
    loading.set(lakeId, promise);
    // A failed first load must not stick for the whole visit.
    const attempt = promise;
    void promise.then((result) => {
      if (!result) setTimeout(() => loading.get(lakeId) === attempt && loading.delete(lakeId), RETRY_AFTER_FAILURE_MS);
    });
  }
  return promise;
}

const covers = (pkg: TimetablePackage, date: string) => date >= pkg.validFrom && date <= pkg.validUntil;

/** Connections from the package, or null when it cannot answer (not loaded, date outside it, unknown pier). */
export async function packageConnections(
  fromId: string,
  toId: string,
  date: string,
  time: string,
  limit: number,
  lakeId = DEFAULT_LAKE,
): Promise<Connection[] | null> {
  const loaded = await getTimetable(lakeId);
  if (!loaded || !covers(loaded.pkg, date)) return null;
  if (!loaded.index.stopIds.includes(fromId) || !loaded.index.stopIds.includes(toId)) return null;
  const [hours, minutes] = time.split(':').map(Number);
  const itineraries = findItineraries(loaded.index, { from: fromId, to: toId, date, afterSec: hours * 3600 + minutes * 60, limit });
  return toConnections(loaded.pkg, date, itineraries);
}

// The last answer of packageConnectedPiers: the pickers ask again on every keystroke and focus.
let connectedCache: { loaded: object; key: string; pairs: Map<string, Set<string>> } | null = null;

/**
 * For every pier of the lake, the piers a search from `date` at `time` finds a trip to (see
 * `connectedStops`), so the pier pickers offer only pairs that give trips. Null when the package
 * cannot answer for that date (not loaded, or the date is outside it): the search then goes to the
 * public API, so the pickers stay unfiltered.
 */
export async function packageConnectedPiers(date: string, time: string, lakeId = DEFAULT_LAKE): Promise<Map<string, Set<string>> | null> {
  const loaded = await getTimetable(lakeId);
  if (!loaded || !covers(loaded.pkg, date)) return null;
  const key = `${date}T${time}`;
  if (connectedCache?.loaded === loaded && connectedCache.key === key) return connectedCache.pairs;
  const [hours, minutes] = time.split(':').map(Number);
  const pairs = connectedStops(loaded.index, date, hours * 3600 + minutes * 60);
  connectedCache = { loaded, key, pairs };
  return pairs;
}

/** The next departures from one pier, or null when the package cannot answer. */
export async function packageUpcoming(pierId: string, count: number, lakeId = DEFAULT_LAKE): Promise<UpcomingItem[] | null> {
  const loaded = await getTimetable(lakeId);
  const now = zurichNow();
  if (!loaded || !covers(loaded.pkg, now.date) || !loaded.index.stopIds.includes(pierId)) return null;
  const departures = findDepartures(loaded.index, { from: pierId, date: now.date, afterSec: now.secondsOfDay, limit: count });
  return toUpcoming(loaded.pkg, now.date, departures);
}

/**
 * The numbered piers of one stop with their positions (Luzern, Zürich Bürkliplatz, Wädenswil), or
 * null when the package gives none for it or is not loaded.
 */
export async function packagePiers(pierId: string, lakeId = DEFAULT_LAKE): Promise<TimetablePier[] | null> {
  const loaded = await getTimetable(lakeId);
  return loaded?.pkg.stops.find((stop) => stop.id === pierId)?.piers ?? null;
}
