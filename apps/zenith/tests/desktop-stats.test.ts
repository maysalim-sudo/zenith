import assert from 'node:assert/strict';
import { test } from 'node:test';
import { axis, months, monthsTitle, ranked } from '../src/desktop/stats/model.ts';

test('January has the eleven months before it, oldest first, with nothing where nothing was watched', () => {
  const m = months([{ month: '2026-12', minutes: 90 }, { month: '2027-01', minutes: 30 }], '2027-01-05');
  assert.deepEqual(m.map((x) => x.month), ['2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01']);
  assert.deepEqual(m.map((x) => x.minutes), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 90, 30]);
  assert.equal(m[0].label, 'February');
  assert.equal(m[11].label, 'January');
});

test('the last day of a long month doesn’t skip a short one', () => {
  assert.deepEqual(months([], '2026-03-31').slice(-3).map((x) => x.month), ['2026-01', '2026-02', '2026-03']);
});

test('the chart says which months it shows', () => {
  assert.equal(monthsTitle(months([], '2026-12-26')), 'Hours each month, 2026');
  assert.equal(monthsTitle(months([], '2027-01-05')), 'Hours each month, February 2026 to January 2027');
});

test('the side counts hours in at most five round steps', () => {
  assert.deepEqual(axis(0), [0, 1]);
  assert.deepEqual(axis(60), [0, 1]);
  assert.deepEqual(axis(61), [0, 1, 2]);
  assert.deepEqual(axis(2520), [0, 10, 20, 30, 40, 50]);
  assert.deepEqual(axis(6 * 60), [0, 2, 4, 6]);
  // A whole library marked as watched in one month.
  assert.deepEqual(axis(4100 * 60), [0, 1000, 2000, 3000, 4000, 5000]);
});

test('most first, none left out, nothing for what there is none of', () => {
  assert.deepEqual(ranked({ watching: 3, completed: 9, dropped: 0, waiting: 3 }), [
    { name: 'Completed', count: 9 },
    { name: 'Watching', count: 3 },
    { name: 'Up to date', count: 3 },
  ]);
});
