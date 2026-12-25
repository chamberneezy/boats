// The same boat going on from the pier where its trip ends, at the same minute, is one trip for
// riders (CGN 232 + 233: Ouchy 12:30 - St-Gingolph 13:25 - Montreux 14:25, as the official
// timetable shows it); a turnaround with a wait stays two trips.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { joinThroughBoats, type BuiltTrip } from '../build-package.ts';

const trip = (id: string, kurs: string, block: string, calls: [string, number, number][]): BuiltTrip => ({
  id,
  line: '3100',
  kurs,
  headsign: calls[calls.length - 1][0],
  service: 0,
  block,
  pierIds: calls.map(([pier]) => pier),
  stops: calls.map(([, arrival, departure]) => [-1, arrival, departure, null]),
});
const h = (hours: number, minutes = 0) => hours * 3600 + minutes * 60;

test('a boat going on at the same minute becomes one trip', () => {
  const joined = joinThroughBoats(
    [
      trip('a', '232', '66949', [['ouchy', h(12, 30), h(12, 30)], ['st-gingolph', h(13, 25), h(13, 25)]]),
      trip('b', '233', '66949', [['st-gingolph', h(13, 25), h(13, 25)], ['montreux', h(14, 25), h(14, 30)], ['ouchy', h(15, 50), h(15, 50)]]),
    ],
    () => {},
  );
  assert.equal(joined.length, 1);
  assert.equal(joined[0].kurs, '232');
  assert.deepEqual(joined[0].alsoKurs, ['233']);
  assert.deepEqual(joined[0].pierIds, ['ouchy', 'st-gingolph', 'montreux', 'ouchy']);
  assert.deepEqual(joined[0].stops[1], [-1, h(13, 25), h(13, 25), null]);
  assert.equal(joined[0].headsign, 'ouchy');
});

test('a turnaround with a wait, another boat or no block stays separate', () => {
  const ferry = [
    trip('a', '1', 'f', [['horgen', h(8), h(8)], ['meilen', h(8, 10), h(8, 10)]]),
    trip('b', '2', 'f', [['meilen', h(8, 15), h(8, 15)], ['horgen', h(8, 25), h(8, 25)]]),
  ];
  assert.equal(joinThroughBoats(ferry, () => {}).length, 2);
  const otherBoat = [
    trip('a', '1', 'x', [['ouchy', h(12), h(12)], ['cully', h(12, 30), h(12, 30)]]),
    trip('b', '2', 'y', [['cully', h(12, 30), h(12, 30)], ['ouchy', h(13), h(13)]]),
  ];
  assert.equal(joinThroughBoats(otherBoat, () => {}).length, 2);
  const noBlock = otherBoat.map((t) => ({ ...t, block: '' }));
  assert.equal(joinThroughBoats(noBlock, () => {}).length, 2);
});
