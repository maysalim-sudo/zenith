import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canTick, episodeState, openingSeason, tickAction, tickLabel } from '../src/desktop/library/episodes.ts';

const e = (season: number, episode: number) => ({ season, episode });

test('where an episode stands', () => {
  const state = (ep: { season: number; episode: number }) => episodeState(ep, e(2, 6), e(2, 9), e(2, 7));
  assert.equal(state(e(1, 9)), 'watched');
  assert.equal(state(e(2, 6)), 'watched');
  assert.equal(state(e(2, 7)), 'next');
  assert.equal(state(e(2, 8)), 'open');
  assert.equal(state(e(2, 10)), 'unaired');
  assert.equal(episodeState(e(1, 1), null, e(2, 9), null), 'open'); // not in the library
  assert.equal(episodeState(e(1, 1), null, null, null), 'unaired'); // nothing aired yet
});

test('ticking and unticking', () => {
  assert.deepEqual(tickAction(e(2, 5), true), { type: 'set', season: 2, episode: 5 });
  assert.deepEqual(tickAction(e(2, 5), false), { type: 'set', season: 2, episode: 4 });
  assert.deepEqual(tickAction(e(2, 1), false), { type: 'set', season: 2, episode: 0 });
  assert.equal(tickLabel(e(2, 5), true), 'Watched up to S2 E5');
  assert.equal(tickLabel(e(2, 5), false), 'Unmarked from S2 E5');
});

test('a special is never tickable, nor an episode that hasn’t aired', () => {
  assert.equal(canTick(e(0, 1), e(2, 9)), false);
  assert.equal(canTick(e(2, 9), e(2, 9)), true);
  assert.equal(canTick(e(2, 10), e(2, 9)), false);
  assert.equal(episodeState(e(0, 1), e(2, 6), e(2, 9), e(2, 7)), 'open');
});

test('the season to open: of the next episode, else the first real one', () => {
  const seasons = [0, 1, 2, 3].map((seasonNumber) => ({ seasonNumber }));
  assert.equal(openingSeason(seasons, e(2, 7), null), 2);
  assert.equal(openingSeason(seasons, null, null), 1);
  assert.equal(openingSeason(seasons, e(9, 1), null), 1);
  assert.equal(openingSeason(seasons, e(2, 7), 3), 3);
  assert.equal(openingSeason(seasons, e(2, 7), 8), 2);
  assert.equal(openingSeason([{ seasonNumber: 0 }], null, null), 0);
});
