import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextCountdown, slipped, startAt } from '../src/watch/player/autoplay.ts';

test('counts down whole seconds from 8', () => {
  assert.equal(nextCountdown(1000, 1000), 8);
  assert.equal(nextCountdown(1000, 1500), 8);
  assert.equal(nextCountdown(1000, 2000), 7);
  assert.equal(nextCountdown(1000, 8999), 1);
});

test('reaches 0 at the end and stays there: a clock that looks every 250 ms never sees the exact end', () => {
  assert.equal(nextCountdown(1000, 9000), 0);
  assert.equal(nextCountdown(1000, 9137), 0);
});

test('a custom length works', () => {
  assert.equal(nextCountdown(0, 0, 5000), 5);
});

test('a saved place at the very end starts over; a video that only changes windows keeps its second', () => {
  assert.equal(startAt({ at: 600, duration: 3000, time: 0, exact: false }), 600);
  assert.equal(startAt({ at: 2983, duration: 3000, time: 0, exact: false }), null);
  assert.equal(startAt({ at: 2983, duration: 3000, time: 0, exact: true }), 2983);
  // Never past the end: it would be over before it starts.
  assert.equal(startAt({ at: 2999.6, duration: 3000, time: 0, exact: true }), 2998);
  // A server that remembers a place of its own: yours counts. Already there: stay.
  assert.equal(startAt({ at: 600, duration: 3000, time: 39, exact: false }), 600);
  assert.equal(startAt({ at: 600, duration: 3000, time: 598, exact: true }), null);
  assert.equal(startAt({ at: 0, duration: 3000, time: 0, exact: true }), null);
  assert.equal(startAt({ at: undefined, duration: 3000, time: 0, exact: false }), null);
});

test('a server that goes back to the beginning after the jump is told again, a few times at most', () => {
  const o = { to: 300, time: 0, tries: 1, waited: 600 };
  assert.equal(slipped(o), true);
  assert.equal(slipped({ ...o, time: 299 }), false);
  // The last jump may still be on its way.
  assert.equal(slipped({ ...o, waited: 100 }), false);
  assert.equal(slipped({ ...o, tries: 5 }), false);
  // Near the beginning there's nothing to put right.
  assert.equal(slipped({ ...o, to: 8 }), false);
});
