// src/data/serviceChanges.json must only name real lakes, piers and dates, and applying it must take
// withdrawn trips out of a package on exactly the days it covers, and nowhere else.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findPierInLake } from '../../src/piers.ts';
import { SERVICE_CHANGES, applyServiceChanges, isWithdrawnLeg } from '../../src/timetable/serviceChanges.ts';
import type { ServiceChange, ServiceChanges } from '../../src/timetable/serviceChanges.ts';
import type { TimetablePackage } from '../../src/timetable/types.ts';
import { LAKES } from '../lakes.ts';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

test('serviceChanges.json names real lakes, piers and dates', () => {
  for (const stop of SERVICE_CHANGES.stops) {
    assert.ok(findPierInLake(stop.lake, stop.id), `${stop.id}: an added stop must be in the lake's pier list on every platform`);
    assert.ok(stop.note.length > 0, `${stop.id}: says where it comes from`);
  }
  for (const change of SERVICE_CHANGES.changes) {
    const where = `${change.lake} line ${change.line}`;
    assert.ok(LAKES[change.lake], `${where}: unknown lake`);
    assert.match(change.from, ISO_DATE, `${where}: from`);
    if (change.until !== null) {
      assert.match(change.until, ISO_DATE, `${where}: until`);
      assert.ok(change.until >= change.from, `${where}: until before from`);
    }
    assert.ok(change.note.length > 0, `${where}: every change says where it comes from`);
    for (const day of change.weekdays ?? []) assert.ok(day >= 1 && day <= 7, `${where}: weekday ${day}`);
    for (const id of change.skipStops ?? []) assert.ok(findPierInLake(change.lake, id), `${where}: skips ${id}, not a pier of the lake`);
    for (const d of change.departures ?? []) {
      assert.ok(findPierInLake(change.lake, d.pier), `${where}: departure from ${d.pier}, not a pier of the lake`);
      assert.match(d.time, /^([01]\d|2[0-3]):[0-5]\d$/, `${where}: departure time must be HH:MM`);
    }
    if (change.sameAs !== undefined) {
      assert.match(change.sameAs, ISO_DATE, `${where}: sameAs`);
      assert.ok(!change.keep && !change.moveStops && !change.after, `${where}: sameAs stands alone`);
    }
    if (change.after !== undefined) assert.match(change.after, /^([01]\d|2[0-3]):[0-5]\d$/, `${where}: after must be HH:MM`);
    for (const id of Object.values(change.moveStops ?? {})) assert.ok(findPierInLake(change.lake, id), `${where}: moves to ${id}, not a pier of the lake`);
    for (const [kurs, piers] of Object.entries(change.keep ?? {})) {
      assert.ok(piers.length >= 2, `${where} Kurs ${kurs}: a trip needs two piers`);
      for (const id of piers) assert.ok(findPierInLake(change.lake, id), `${where} Kurs ${kurs}: ${id} is not a pier of the lake`);
    }
  }
});

// Ten days from 2026-10-15, every trip runs every day (bits 0-9 set).
const EVERY_DAY = Buffer.from([0xff, 0x03]).toString('base64');

function samplePackage(): TimetablePackage {
  const stop = (id: string) => ({ id, name: `Pier ${id}`, shortName: id, lat: 0, lon: 0, hasMultiplePiers: false });
  return {
    schemaVersion: 1,
    lakeId: 'lake-zurich',
    source: { name: 'test', feed: 'test' },
    validFrom: '2026-10-15',
    validUntil: '2026-10-24',
    timezone: 'Europe/Zurich',
    settings: { minTransferMinutes: 5, maxWaitMinutes: 120, transferMinutesByStop: {}, hubs: [] },
    stops: [stop('A'), stop('B'), stop('C')],
    lines: [{ id: '1', category: 'BAT' }, { id: '2', category: 'BAT' }],
    services: [{ id: 'S', days: EVERY_DAY }],
    trips: [
      { id: 't1', line: '1', kurs: '10', headsign: 'Pier C', service: 0, stops: [[0, 36000, 36000, null], [1, 37800, 37800, null], [2, 39600, 39600, null]] },
      { id: 't2', line: '1', kurs: '11', headsign: 'Pier C', service: 0, stops: [[0, 43200, 43200, null], [2, 45000, 45000, null]] },
      { id: 't3', line: '2', kurs: '20', headsign: 'Pier B', service: 0, stops: [[0, 50400, 50400, null], [1, 52200, 52200, null]] },
    ],
  };
}

const daysOf = (pkg: TimetablePackage, service: number): number[] => {
  const bytes = Buffer.from(pkg.services[service].days, 'base64');
  return Array.from({ length: bytes.length * 8 }, (_, i) => i).filter((i) => bytes[i >> 3] & (1 << (i & 7)));
};

// Trip numbers belong to one timetable year: the next one (from the second Sunday of December)
// renumbers them, and a rule naming them then removes the wrong boats (Lake Zurich's low-water rules,
// written in October 2026 with no end, cut real boats from 13 December until 25 December).
function lastDayOfTimetableYear(date: string): string {
  const year = Number(date.slice(0, 4));
  const changeDay = (y: number) => {
    const first = new Date(Date.UTC(y, 11, 1));
    const firstSunday = 1 + ((7 - first.getUTCDay()) % 7);
    return new Date(Date.UTC(y, 11, firstSunday + 7));
  };
  const change = changeDay(year);
  const end = date < change.toISOString().slice(0, 10) ? change : changeDay(year + 1);
  return new Date(end.getTime() - 86_400_000).toISOString().slice(0, 10);
}

test('the timetable year ends the day before the second Sunday of December', () => {
  assert.equal(lastDayOfTimetableYear('2026-10-19'), '2026-12-12');
  assert.equal(lastDayOfTimetableYear('2026-12-13'), '2027-12-11');
  assert.equal(lastDayOfTimetableYear('2027-12-12'), '2028-12-09');
});

test('a change naming trips by number ends within its timetable year', () => {
  for (const change of SERVICE_CHANGES.changes) {
    const byNumber = Object.keys(change.keep ?? {}).some((kurs) => kurs !== '*') || Boolean(change.departures);
    if (!byNumber) continue;
    const last = lastDayOfTimetableYear(change.from);
    assert.ok(
      change.until !== null && change.until <= last,
      `${change.lake} line ${change.line} from ${change.from}: names trips by number, so it needs an "until" no later than ${last}`,
    );
  }
});

test('a change splits trips by day: dropped or cut on its days, untouched before', () => {
  const changes: ServiceChange[] = [
    { lake: 'lake-zurich', line: '1', from: '2026-10-19', until: '2026-10-21', note: 'test', keep: { '10': ['A', 'B'] } },
    { lake: 'lake-geneva', line: '2', from: '2026-10-15', until: null, note: 'other lake' },
  ];
  const out = applyServiceChanges(samplePackage(), { stops: [], changes });
  const trip = (id: string) => out.trips.filter((t) => t.id === id);

  // Kurs 10: as before outside 19-21 October, only A -> B on those days.
  const [t1] = trip('t1');
  assert.deepEqual(daysOf(out, t1.service), [0, 1, 2, 3, 7, 8, 9]);
  const [cut] = trip('t1~2026-10-19');
  assert.deepEqual(daysOf(out, cut.service), [4, 5, 6]);
  assert.deepEqual(cut.stops.map((call) => call[0]), [0, 1]);
  assert.equal(cut.headsign, 'Pier B');
  // Kurs 11 isn't kept, so it doesn't run 19-21 October.
  assert.deepEqual(daysOf(out, trip('t2')[0].service), [0, 1, 2, 3, 7, 8, 9]);
  assert.equal(trip('t2~2026-10-19').length, 0);
  // Another lake's change never touches this package.
  assert.equal(trip('t3')[0].service, 0);
});

test('a change with no end withdraws a whole line to the end of the package', () => {
  const changes: ServiceChange[] = [{ lake: 'lake-zurich', line: '2', from: '2026-10-15', until: null, note: 'test' }];
  const out = applyServiceChanges(samplePackage(), { stops: [], changes });
  assert.deepEqual(out.trips.map((t) => t.id).sort(), ['t1', 't2']);
  assert.equal(JSON.stringify(applyServiceChanges(samplePackage(), { stops: [], changes })), JSON.stringify(out), 'same input, same file');
});

test('isWithdrawnLeg agrees with the package rules', () => {
  const changes: ServiceChange[] = [{ lake: 'lake-zurich', line: '1', from: '2026-10-19', until: null, note: 'test', keep: { '10': ['A', 'B'] } }];
  const all = { stops: [], changes };
  assert.equal(isWithdrawnLeg('lake-zurich', '1', '10', 'A', 'B', '2026-10-19', null, all), false);
  assert.equal(isWithdrawnLeg('lake-zurich', '1', '10', 'A', 'C', '2026-10-19', null, all), true);
  assert.equal(isWithdrawnLeg('lake-zurich', '1', '11', 'A', 'C', '2026-10-19', null, all), true);
  assert.equal(isWithdrawnLeg('lake-zurich', '1', '11', 'A', 'C', '2026-10-18', null, all), false);
  assert.equal(isWithdrawnLeg('lake-lucerne', '1', '11', 'A', 'C', '2026-10-19', null, all), false);
});

test('a change can move a stop to a new pier, on some weekdays only', () => {
  const changes: ServiceChanges = {
    stops: [{ lake: 'lake-zurich', id: 'D', name: 'Pier D', shortName: 'D', lat: 1, lon: 2, note: 'test' }],
    // 2026-10-15 is a Thursday: index 2 and 3 are Saturday and Sunday.
    changes: [
      { lake: 'lake-zurich', line: '1', from: '2026-10-15', until: null, weekdays: [6, 7], note: 'test', moveStops: { C: 'D' }, keep: { '*': ['A', 'D'] } },
    ],
  };
  const out = applyServiceChanges(samplePackage(), changes);
  const d = out.stops.findIndex((s) => s.id === 'D');
  assert.deepEqual(out.stops[d], { id: 'D', name: 'Pier D', shortName: 'D', lat: 1, lon: 2, hasMultiplePiers: false });
  const moved = out.trips.filter((t) => t.id.startsWith('t2~'));
  assert.equal(moved.length, 1);
  assert.deepEqual(moved[0].stops, [[0, 43200, 43200, null], [d, 45000, 45000, null]]);
  assert.deepEqual(daysOf(out, moved[0].service), [2, 3, 9]);
  assert.deepEqual(daysOf(out, out.trips.find((t) => t.id === 't2')!.service), [0, 1, 4, 5, 6, 7, 8]);
  // The old pier is not where the boat goes on those days; the new one is.
  assert.equal(isWithdrawnLeg('lake-zurich', '1', '11', 'A', 'C', '2026-10-17', null, changes), true);
  assert.equal(isWithdrawnLeg('lake-zurich', '1', '11', 'A', 'D', '2026-10-17', null, changes), false);
  assert.equal(isWithdrawnLeg('lake-zurich', '1', '11', 'A', 'C', '2026-10-19', null, changes), false);
});

test('a change with `after` leaves the earlier trips of the day alone', () => {
  // Line 1 closes after 11:00 on 2026-10-19 (index 4): t1 leaves A at 10:00 and runs, t2 at 12:00 does not.
  const changes: ServiceChanges = {
    stops: [],
    changes: [{ lake: 'lake-zurich', line: '1', from: '2026-10-19', until: '2026-10-19', after: '11:00', note: 'test' }],
  };
  const out = applyServiceChanges(samplePackage(), changes);
  assert.deepEqual(daysOf(out, out.trips.find((t) => t.id === 't1')!.service), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(daysOf(out, out.trips.find((t) => t.id === 't2')!.service), [0, 1, 2, 3, 5, 6, 7, 8, 9]);
  assert.equal(out.trips.filter((t) => t.id.startsWith('t2~')).length, 0);
  assert.equal(isWithdrawnLeg('lake-zurich', '1', '11', 'A', 'C', '2026-10-19', 12 * 3600, changes), true);
  assert.equal(isWithdrawnLeg('lake-zurich', '1', '10', 'A', 'B', '2026-10-19', 10 * 3600, changes), false);
  assert.equal(isWithdrawnLeg('lake-zurich', '1', '10', 'A', 'B', '2026-10-19', 11 * 3600, changes), false);
  assert.equal(isWithdrawnLeg('lake-zurich', '1', '11', 'A', 'C', '2026-10-20', 12 * 3600, changes), false);
});

test('a change with `sameAs` runs the reference day\'s trips on its days', () => {
  // t2 (line 1) runs every day except index 1 (2026-10-16); t1 runs every day. From 2026-10-19 to
  // 10-20 (index 4-5) line 1 runs as on 2026-10-16: t1 only. Line 2 and other days are untouched.
  const pkg = samplePackage();
  pkg.services.push({ id: 'T', days: Buffer.from([0xfd, 0x03]).toString('base64') });
  pkg.trips[1].service = 1;
  const changes: ServiceChanges = {
    stops: [],
    changes: [{ lake: 'lake-zurich', line: '1', from: '2026-10-19', until: '2026-10-20', sameAs: '2026-10-16', note: 'test' }],
  };
  const out = applyServiceChanges(pkg, changes);
  assert.deepEqual(daysOf(out, out.trips.find((t) => t.id === 't1')!.service), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(daysOf(out, out.trips.find((t) => t.id === 't2')!.service), [0, 2, 3, 6, 7, 8, 9]);
  assert.deepEqual(daysOf(out, out.trips.find((t) => t.id === 't3')!.service), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  // A reference outside the package changes nothing rather than emptying the line.
  const outside = applyServiceChanges(samplePackage(), { stops: [], changes: [{ ...changes.changes[0], sameAs: '2027-01-01' }] });
  assert.deepEqual(outside.trips.map((t) => daysOf(outside, t.service).length), [10, 10, 10]);
  // Not judged on answers from the public API: it cannot know the reference day's trips.
  assert.equal(isWithdrawnLeg('lake-zurich', '1', '11', 'A', 'C', '2026-10-19', 12 * 3600, changes), false);
});

test('closed piers add up, and `departures` names single trips', () => {
  // B closed 10-19..10-22, C closed 10-21..10-24 on line 1: t1 (A-B-C) runs A-C, then A-B, then is
  // dropped where both are closed (one call left); t2 (A-C) is dropped where C is closed.
  const changes: ServiceChanges = {
    stops: [],
    changes: [
      { lake: 'lake-zurich', line: '1', from: '2026-10-19', until: '2026-10-22', skipStops: ['B'], note: 'test', auto: 'x1' },
      { lake: 'lake-zurich', line: '1', from: '2026-10-21', until: '2026-10-24', skipStops: ['C'], note: 'test', auto: 'x2' },
      // Line 2's 14:00 from A does not run on 2026-10-16 (index 1).
      { lake: 'lake-zurich', line: '2', from: '2026-10-16', until: '2026-10-16', departures: [{ pier: 'A', time: '14:00' }], note: 'test' },
    ],
  };
  const out = applyServiceChanges(samplePackage(), changes);
  const trip = (id: string) => out.trips.find((t) => t.id === id)!;
  assert.deepEqual(daysOf(out, trip('t1').service), [0, 1, 2, 3]);
  assert.deepEqual(trip('t1~skip-B').stops.map((c) => c[0]), [0, 2]);
  assert.deepEqual(daysOf(out, trip('t1~skip-B').service), [4, 5]);
  assert.equal(out.trips.some((t) => t.id === 't1~skip-B.C'), false);
  assert.deepEqual(trip('t1~skip-C').stops.map((c) => c[0]), [0, 1]);
  assert.deepEqual(daysOf(out, trip('t1~skip-C').service), [8, 9]);
  assert.deepEqual(daysOf(out, trip('t2').service), [0, 1, 2, 3, 4, 5]);
  assert.equal(out.trips.filter((t) => t.id.startsWith('t2~')).length, 0);
  assert.deepEqual(daysOf(out, trip('t3').service), [0, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(isWithdrawnLeg('lake-zurich', '1', '10', 'A', 'B', '2026-10-19', 10 * 3600, changes), true);
  assert.equal(isWithdrawnLeg('lake-zurich', '1', '10', 'A', 'C', '2026-10-19', 10 * 3600, changes), false);
  assert.equal(isWithdrawnLeg('lake-zurich', '2', '20', 'A', 'B', '2026-10-16', 14 * 3600, changes), true);
  assert.equal(isWithdrawnLeg('lake-zurich', '2', '20', 'A', 'B', '2026-10-16', 15 * 3600, changes), false);
});
