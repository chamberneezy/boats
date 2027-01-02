// Internal-only data-availability reporting. Users never see which source served their
// results; every search reports here instead so availability can be monitored.
//
// Today this only writes to the console. To feed a real backend/log pipeline, send the
// event from `reportDataSource` (e.g. navigator.sendBeacon to a logging endpoint).

export type DataSource = 'package' | 'live' | 'cache-fresh' | 'cache-stale' | 'bundled-fallback' | 'none';

export interface DataSourceEvent {
  source: DataSource;
  fromId: string;
  toId: string;
  date: string;
  time: string;
  resultCount: number;
  // Why a non-live source was used (network error message, or an empty live response).
  reason?: string;
  cachedAt?: string;
}

// The last report per pier pair, for the `search` event's `timetable_tier` (src/analytics): only the
// source and the cache's age are read there, never `reason`.
const lastBySearch = new Map<string, DataSourceEvent>();
export const lastDataSource = (fromId: string, toId: string): DataSourceEvent | undefined => lastBySearch.get(`${fromId}>${toId}`);

export function reportDataSource(event: DataSourceEvent): void {
  if (event.toId) lastBySearch.set(`${event.fromId}>${event.toId}`, event);
  const payload = { ...event, timestamp: new Date().toISOString() };
  if (event.source === 'live' || event.source === 'cache-fresh') {
    console.info('[data-source]', payload);
  } else {
    console.warn('[data-source]', payload);
  }
}

// ---- Published data that could not be loaded ---------------------------------------------------

/** What failed to load: a lake's timetable package, the directory, the notices, or a 3D relief. */
export type DataLoadError = 'package' | 'directory' | 'notice' | 'relief';
type DataLoadListener = (errorType: DataLoadError, lakeId?: string) => void;

// No imports here: the loaders (src/directory.ts, src/notices.ts) also run under plain Node in the
// pipeline. The web's analytics registers a listener (src/analytics/dataLoad.ts); nothing else does.
const dataLoadListeners = new Set<DataLoadListener>();
export function onDataLoadFailed(listener: DataLoadListener): () => void {
  dataLoadListeners.add(listener);
  return () => dataLoadListeners.delete(listener);
}

/** A fetch of published data failed (offline, an HTTP error, a damaged file). Only the kind and the lake travel on. */
export function reportDataLoadFailed(errorType: DataLoadError, lakeId?: string): void {
  for (const listener of dataLoadListeners) listener(errorType, lakeId);
}
