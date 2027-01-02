// `data_load_failed` (GA4 measurement plan, QA): published data that could not be loaded. The loaders
// report through src/dataSourceMonitor.ts (which they can import under plain Node too); this module,
// imported once from main.tsx, turns a report into the event: at most once per `error_type` per page
// load, with only the kind and the lake, never a message or a URL.
import { useEffect } from 'react';
import { onDataLoadFailed, reportDataLoadFailed, type DataLoadError } from '../dataSourceMonitor';
import { ANALYTICS_ON, track } from './track';

const sent = new Set<DataLoadError>();

if (ANALYTICS_ON) {
  onDataLoadFailed((errorType, lakeId) => {
    // Not measured (yet): nothing is spent, so a failure after the visitor accepts still counts.
    if (sent.has(errorType) || !window.__lacusStarted) return;
    sent.add(errorType);
    track('data_load_failed', { error_type: errorType, lake_id: lakeId });
  });
}

/**
 * A page that frames a 3D relief (public/hero/lake.html, the Home hero) hears from it when three.js or
 * the lake's files could not be loaded (`{ type: 'lacus-relief', event: 'failed' }`, same origin only).
 */
export function useReliefFailure(lakeId: string | undefined) {
  useEffect(() => {
    if (!ANALYTICS_ON || !lakeId) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== location.origin) return;
      const data = event.data as { type?: unknown; event?: unknown } | null;
      if (data?.type === 'lacus-relief' && data.event === 'failed') reportDataLoadFailed('relief', lakeId);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [lakeId]);
}
