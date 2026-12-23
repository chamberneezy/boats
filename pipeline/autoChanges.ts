// Automatic timetable changes and notices, written hourly by the disruption check from official
// messages (deploy/jobs/autoChanges.mjs) to gs://lacus-data/ops/auto-changes.json. deploy/publish.sh
// sets AUTO_CHANGES_URL, so they join the hand-made src/data/serviceChanges.json and
// src/data/notices.json; local builds and tests leave it unset and use the hand-made files only.
// A file that can't be read, or an entry that isn't valid, is left out: the publish never fails for it.
import type { ServiceChange } from '../src/timetable/serviceChanges.ts';
import type { LakeNotice } from '../src/timetable/types.ts';
import { LAKES } from './lakes.ts';

export interface AutoChanges {
  changes: ServiceChange[];
  notices: LakeNotice[];
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const PIER = /^\d{7}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validAutoChange(c: ServiceChange): boolean {
  return (
    Boolean(LAKES[c?.lake]) &&
    typeof c.line === 'string' &&
    c.line.length > 0 &&
    ISO_DATE.test(c.from ?? '') &&
    (c.until === null || (ISO_DATE.test(c.until ?? '') && c.until >= c.from)) &&
    typeof c.auto === 'string' &&
    !c.keep &&
    !c.moveStops &&
    !c.sameAs &&
    !c.after &&
    (c.skipStops === undefined || (Array.isArray(c.skipStops) && c.skipStops.length > 0 && c.skipStops.every((id) => PIER.test(id)))) &&
    (c.departures === undefined ||
      (Array.isArray(c.departures) && c.departures.length > 0 && c.departures.every((d) => PIER.test(d?.pier ?? '') && TIME.test(d?.time ?? '')))) &&
    // Each says what it takes away: piers, or named trips.
    Boolean(c.skipStops || c.departures)
  );
}

let loaded: Promise<AutoChanges> | null = null;

export function loadAutoChanges(): Promise<AutoChanges> {
  loaded ??= (async () => {
    const url = process.env.AUTO_CHANGES_URL;
    const none: AutoChanges = { changes: [], notices: [] };
    if (!url) return none;
    try {
      const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(20_000) });
      if (response.status === 404) return none;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as { changes?: ServiceChange[]; notices?: LakeNotice[] };
      const changes = (data.changes ?? []).filter(validAutoChange);
      const dropped = (data.changes ?? []).length - changes.length;
      if (dropped) console.error(`!! ${dropped} automatic change(s) not valid; left out`);
      return { changes, notices: Array.isArray(data.notices) ? data.notices : [] };
    } catch (error) {
      console.error(`!! automatic changes not read from ${url} (${(error as Error).message}); publishing without them`);
      return none;
    }
  })();
  return loaded;
}
