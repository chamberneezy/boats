// The same boat (the feed's block_id) going on at the same minute from the pier where its trip
// ends is one trip for riders, as the official timetable shows it (CGN 232 + 233: Ouchy 12:30 -
// St-Gingolph 13:25 - Montreux 14:25). A wait at the pier, another boat, or a join that would make
// a trip leave one pier twice stays separate (the search keys results by trip and piers).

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

test('a wait at the pier, or leaving one pier twice, stays separate', () => {
  const ouchy = [
    trip('a', '231', 'b', [['vevey', h(11, 23), h(11, 23)], ['ouchy', h(12, 20), h(12, 20)]]),
    trip('b', '232', 'b', [['ouchy', h(12, 30), h(12, 30)], ['st-gingolph', h(13, 25), h(13, 25)]]),
  ];
  assert.equal(joinThroughBoats(ouchy, () => {}).length, 2);
  const shuttle = [
    trip('a', '1', 'b', [['jardin', h(10), h(10)], ['paquis', h(10, 10), h(10, 10)]]),
    trip('b', '2', 'b', [['paquis', h(10, 10), h(10, 10)], ['jardin', h(10, 20), h(10, 20)], ['eaux-vives', h(10, 30), h(10, 30)]]),
  ];
  assert.equal(joinThroughBoats(shuttle, () => {}).length, 2);
});

test('another boat or no block stays separate', () => {
  const otherBoat = [
    trip('a', '1', 'x', [['ouchy', h(12), h(12)], ['cully', h(12, 30), h(12, 30)]]),
    trip('b', '2', 'y', [['cully', h(12, 30), h(12, 30)], ['ouchy', h(13), h(13)]]),
  ];
  assert.equal(joinThroughBoats(otherBoat, () => {}).length, 2);
  const noBlock = otherBoat.map((t) => ({ ...t, block: '' }));
  assert.equal(joinThroughBoats(noBlock, () => {}).length, 2);
});
