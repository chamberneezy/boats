// The same boat listed twice by the feed, on overlapping days, becomes one trip (Lake Lucerne 2027,
// Kurs 55: Luzern - Alpnachstad 09:38 twice between 5 July and 14 August).
import assert from 'node:assert/strict';
import test from 'node:test';
import { mergeDuplicateTrips, type BuiltTrip } from '../build-package.ts';
import type { TimetableService } from '../../src/timetable/types.ts';

const days = (...bits: number[]) => {
  const bytes = new Uint8Array(2);
  for (const bit of bits) bytes[bit >> 3] |= 1 << (bit & 7);
  return Buffer.from(bytes).toString('base64');
};
const trip = (id: string, service: number, kurs = '55', departure = 9 * 3600 + 38 * 60): BuiltTrip => ({
  id,
  line: '3600',
  kurs,
  headsign: 'Alpnachstad',
  service,
  block: '',
  pierIds: ['8508450', '8508466'],
  stops: [
    [-1, departure, departure, '2'],
    [-1, departure + 5400, departure + 5400, null],
  ],
});

test('the same boat on overlapping days becomes one trip running on all of their days', () => {
  const services: TimetableService[] = [
    { id: 'TA+jw100', days: days(1, 2, 3, 4) },
    { id: 'TA+qi000', days: days(3, 4, 5, 6) },
  ];
  const out = mergeDuplicateTrips([trip('b.j27', 1), trip('a.j27', 0)], services, () => {});
  assert.equal(out.length, 1);
  assert.equal(out[0].id, 'a.j27');
  assert.equal(services[out[0].service].days, days(1, 2, 3, 4, 5, 6));
  assert.equal(services.length, 3);
});

test('a union that already exists is reused, and three copies become one', () => {
  const services: TimetableService[] = [
    { id: 'x', days: days(1, 2) },
    { id: 'y', days: days(2, 3) },
    { id: 'z', days: days(3, 4) },
    { id: 'all', days: days(1, 2, 3, 4) },
  ];
  const out = mergeDuplicateTrips([trip('c', 2), trip('a', 0), trip('b', 1)], services, () => {});
  assert.equal(out.length, 1);
  assert.equal(out[0].service, 3);
  assert.equal(services.length, 4);
});

test('identical trips on separate days, and different trips, stay as they are', () => {
  const services: TimetableService[] = [
    { id: 'summer', days: days(1, 2) },
    { id: 'winter', days: days(8, 9) },
  ];
  assert.equal(mergeDuplicateTrips([trip('a', 0), trip('b', 1)], services, () => {}).length, 2);
  assert.equal(mergeDuplicateTrips([trip('a', 0), trip('b', 0, '56')], services, () => {}).length, 2);
  assert.equal(mergeDuplicateTrips([trip('a', 0), trip('b', 0, '55', 10 * 3600)], services, () => {}).length, 2);
  assert.equal(services.length, 2);
});
