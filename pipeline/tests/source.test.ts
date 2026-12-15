import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timetableYear } from '../source.ts';

test('the timetable year changes on the Sunday after the second Saturday of December', () => {
  const at = (day: string) => timetableYear(new Date(`${day}T12:00:00Z`));
  assert.equal(at('2025-12-13'), 2025);
  assert.equal(at('2025-12-14'), 2026);
  assert.equal(at('2026-06-30'), 2026);
  assert.equal(at('2026-12-12'), 2026);
  assert.equal(at('2026-12-13'), 2027);
  assert.equal(at('2026-12-31'), 2027);
  assert.equal(at('2027-01-01'), 2027);
  assert.equal(at('2027-12-11'), 2027);
  assert.equal(at('2027-12-12'), 2028);
});
