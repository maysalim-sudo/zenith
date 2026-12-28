import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { LibraryItem } from '@zenith/api/lib/types';
import { bulkMessage, canMark, runAll } from '../src/desktop/library/bulk.ts';

const item = (showName: string, extra: Partial<LibraryItem> = {}): LibraryItem => ({ tmdbId: showName.length, mediaType: 'tv', showName, posterPath: null, status: 'watching', progress: { season: 1, episode: 0 }, ...extra });
const [a, b, c] = ['Silo', 'Andor', 'Severance'].map((n) => item(n));

test('some fail: the others still happen, and it says which', async () => {
  const r = await runAll([a, b, c], async (i) => {
    if (i === b) throw new Error('x');
  });
  assert.deepEqual([r.done, r.failed], [[a, c], [b]]);
  assert.equal(bulkMessage('Marked', r), 'Marked 2 of 3. Andor didn’t save.');
});

test('never more than four at once, and in the order they were picked', async () => {
  let now = 0;
  let most = 0;
  const items = Array.from({ length: 11 }, (_, i) => item('x'.repeat(i + 1)));
  const r = await runAll(items, async (i) => {
    most = Math.max(most, ++now);
    await new Promise((done) => setTimeout(done, i.showName.length % 3));
    now--;
  });
  assert.equal(most, 4);
  assert.deepEqual(r.done, items);
});

test('what it says', () => {
  const say = (done: LibraryItem[], failed: LibraryItem[] = []) => bulkMessage('Removed', { done, failed });
  assert.equal(say([a]), 'Removed Silo');
  assert.equal(say([a, b]), 'Removed 2 titles');
  assert.equal(say([], [a]), 'Silo didn’t save.');
  assert.equal(say([a], [b, c]), 'Removed 1 of 3. Andor and Severance didn’t save.');
  assert.equal(say([a], [b, c, a, b]), 'Removed 1 of 5. Andor and 3 more didn’t save.');
});

test('Undo only touches the ones that changed', async () => {
  const r = await runAll([a, b, c], async (i) => {
    if (i === b) throw new Error('x');
  });
  const back: LibraryItem[] = [];
  await runAll(r.done, async (i) => void back.push(i));
  assert.deepEqual(back, [a, c]);
});

test('marking: films not watched yet, and shows that have an episode to watch', () => {
  const film = (isWatched: boolean) => item('Dune', { mediaType: 'movie', isWatched, status: isWatched ? 'completed' : 'plan_to_watch' });
  assert.equal(canMark(film(false)), true);
  assert.equal(canMark(film(true)), false);
  assert.equal(canMark(a), true);
  assert.equal(canMark(item('Silo', { status: 'paused' })), true);
  assert.equal(canMark(item('Silo', { status: 'waiting' })), false);
  assert.equal(canMark(item('Silo', { status: 'completed' })), false);
});
