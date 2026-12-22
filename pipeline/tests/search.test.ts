// Checks the on-device search against real answers from the public API (captured in
// fixtures/api-connections.json by capture-fixtures.ts). Needs a built package:
//   (fixtures/lake-lucerne-timetable-2026-09.json; re-capture both together)

import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createSearchIndex, findItineraries } from '../../src/timetable/search.ts';
import type { Itinerary } from '../../src/timetable/search.ts';
import type { TimetablePackage } from '../../src/timetable/types.ts';

// The saved public-API answers (fixtures/api-connections.json, captured 2026-09-21) are about
// late September 2026, so the tests search the Lucerne package published then (feed of
// 2026-09-19), kept in fixtures, not today's build, which no longer covers those days.
const PACKAGE = join(import.meta.dirname, 'fixtures', 'lake-lucerne-timetable-2026-09.json');
const FIXTURES = join(import.meta.dirname, 'fixtures', 'api-connections.json');

interface ApiLeg { from: string; to: string; line: string; kurs: string; departureSec: number; arrivalSec: number }
interface ApiCase {
  label: string; from: string; to: string; date: string; time: string;
  connections: { transfers: number; departureSec: number; arrivalSec: number; legs: ApiLeg[] }[];
}

// Kept in sync with pipeline/lakes.ts's maxWaitMinutes: we intentionally stop offering a
// connection whose layover is longer than this, even when the public API itself offers one - a
// 10+ hour wait at a lake pier is never a real option, whatever the API says.
const MAX_WAIT_MINUTES = 120;
const longestLayoverMinutes = (legs: ApiLeg[]) =>
  Math.max(0, ...legs.slice(1).map((leg, i) => (leg.departureSec - legs[i].arrivalSec) / 60));

const signature = (legs: ApiLeg[]) => legs.map((l) => `${l.from}>${l.to} ${l.line}/${l.kurs} ${l.departureSec}-${l.arrivalSec}`).join(' + ');
const ours = (it: Itinerary) =>
  signature(it.legs.map((l) => ({ from: l.fromStopId, to: l.toStopId, line: l.line, kurs: l.kurs, departureSec: l.departureSec, arrivalSec: l.arrivalSec })));

const ready = existsSync(PACKAGE) && existsSync(FIXTURES);

test('search agrees with the public API', { skip: ready ? false : 'fixtures missing' }, () => {
  const pkg: TimetablePackage = JSON.parse(readFileSync(PACKAGE, 'utf8'));
  const index = createSearchIndex(pkg);
  const cases: ApiCase[] = JSON.parse(readFileSync(FIXTURES, 'utf8')).cases;

  let total = 0;
  let exact = 0;
  const beaten: string[] = []; // API options that are strictly worse than one of ours: hiding them is intended
  const excludedLongWait: string[] = []; // API options with a layover longer than we now allow: intentional, see MAX_WAIT_MINUTES
  const missing: string[] = []; // API options we neither reproduce, beat, nor intentionally exclude: real gaps
  const missingDirect: string[] = [];
  const extraShortChange: string[] = []; // our connections that change faster than the API ever does
  const apiShortestChange = Math.min(
    ...cases.flatMap((c) => c.connections.filter((k) => k.legs.length === 2).map((k) => (k.legs[1].departureSec - k.legs[0].arrivalSec) / 60)),
  );
  for (const c of cases) {
    const [hours, minutes] = c.time.split(':').map(Number);
    const results = findItineraries(index, { from: c.from, to: c.to, date: c.date, afterSec: hours * 3600 + minutes * 60, limit: 40 });
    const have = new Set(results.map(ours));
    for (const api of c.connections) {
      total++;
      if (have.has(signature(api.legs))) {
        exact++;
        continue;
      }
      const line = `${c.label} ${c.date} ${c.time}: ${api.transfers} transfer(s) ${signature(api.legs)}`;
      if (results.some((mine) => mine.departureSec >= api.departureSec && mine.arrivalSec <= api.arrivalSec && mine.transfers <= api.transfers)) {
        beaten.push(line);
        continue;
      }
      if (longestLayoverMinutes(api.legs) > MAX_WAIT_MINUTES) {
        excludedLongWait.push(line);
        continue;
      }
      missing.push(line);
      if (api.transfers === 0) missingDirect.push(line);
    }
    // The other direction: within the time span the API answered, do we offer changes it never would?
    const lastApiDeparture = Math.max(...c.connections.map((k) => k.departureSec));
    for (const mine of results.filter((r) => r.legs.length === 2 && r.departureSec <= lastApiDeparture && !c.connections.some((k) => signature(k.legs) === ours(r)))) {
      const wait = (mine.legs[1].departureSec - mine.legs[0].arrivalSec) / 60;
      if (wait < apiShortestChange) extraShortChange.push(`${c.label} ${c.date} ${c.time}: change of ${wait} min`);
    }
  }
  console.log(
    `${total} API connections: ${exact} reproduced exactly, ${beaten.length} beaten by a better option of ours (hidden on purpose), ` +
      `${excludedLongWait.length} excluded for a layover over ${MAX_WAIT_MINUTES} min (intentional), ${missing.length} real gaps`,
  );
  console.log(`API's shortest change is ${apiShortestChange} min; connections of ours that change faster: ${extraShortChange.length}`);
  extraShortChange.slice(0, 6).forEach((m) => console.log('  SHORTER', m));
  missing.slice(0, 15).forEach((m) => console.log('  GAP', m));

  assert.equal(missingDirect.length, 0, `direct boats must all match:\n${missingDirect.join('\n')}`);
  assert.equal(missing.length, 0, `API connections that we neither reproduce nor beat:\n${missing.join('\n')}`);
});
