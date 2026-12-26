// The planner page (src/planner.ts): every row of every English guide's "Popular trips" table reads
// (piers, times, boats per day), so the page lists exactly the guides' trips.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { popularTripNames } from '../../src/places.ts';
import { fitsLength, plannerMatches, plannerTrips, readCount, readMinutes } from '../../src/planner.ts';

const DIR = new URL('../../src/content/lakes/', import.meta.url);
const englishGuides = readdirSync(DIR)
  .filter((file) => file.endsWith('.en.md'))
  .map((file) => ({ lakeId: file.replace(/\.en\.md$/, ''), markdown: readFileSync(new URL(file, DIR), 'utf8') }));

test('the guides’ cells read', () => {
  assert.equal(readMinutes('about 2 h 10 min'), 130);
  assert.equal(readMinutes('about 45 min'), 45);
  assert.equal(readMinutes('about 1 h'), 60);
  assert.equal(readMinutes('soon'), null);
  assert.deepEqual(readCount('none'), { count: 0, sundays: false });
  assert.deepEqual(readCount('2 (Sundays)'), { count: 2, sundays: true });
  assert.equal(readCount('a few'), null);
});

test('every popular trip of every guide is on the planner', () => {
  const trips = plannerTrips(englishGuides);
  const lakes = new Set(trips.map((trip) => trip.lakeId));
  assert.equal(lakes.size, englishGuides.length, 'a lake has no trip on the planner');
  // Every row reads; Murten-Neuchâtel rows are shared by two guides and listed once.
  const pairs = new Set(englishGuides.flatMap(({ markdown }) => popularTripNames(markdown).map(([from, to]) => `${from}>${to}`)));
  assert.equal(trips.length, pairs.size, 'a row of a Popular trips table does not read');
  for (const trip of trips) {
    assert.ok(trip.fastest > 0 && trip.usual >= trip.fastest, `${trip.fromName} > ${trip.toName}: times`);
    assert.ok(trip.summer > 0 || trip.winter > 0, `${trip.fromName} > ${trip.toName}: no boats at all`);
  }
});

test('the filters', () => {
  assert.ok(fitsLength(30, 'short') && !fitsLength(31, 'short'));
  assert.ok(fitsLength(60, 'medium') && !fitsLength(61, 'medium') && fitsLength(61, 'long'));
  const trips = plannerTrips(englishGuides);
  for (const trip of plannerMatches(trips, 'winter', 'any')) assert.ok(trip.winter > 0);
  assert.ok(plannerMatches(trips, 'summer', 'any').length > plannerMatches(trips, 'winter', 'any').length);
});
