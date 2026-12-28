import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discoverRows, moveRow } from '../src/desktop/settings/rows.ts';
import { DEFAULT_SETTINGS } from '../src/watch/store/settingsModel.ts';

const pin = (id: string, type: 'tv' | 'movie' = 'tv', tag: string | null = null) => ({ id, filter: { type, genre: null, tag, country: null, sort: 'popular' } as never });

test('only the rows Discover can show are listed: not the phone’s own', () => {
  assert.deepEqual(discoverRows(DEFAULT_SETTINGS.home, false), ['picks', 'trending', 'airing', 'anime']);
});

test('pinned rows are listed too; one that asks for adult titles only while they’re on', () => {
  const home = { ...DEFAULT_SETTINGS.home, pinned: [pin('a'), pin('b', 'tv', 'hentai')], rows: ['pin:a', 'pin:b', ...DEFAULT_SETTINGS.home.rows] as never };
  assert.deepEqual(discoverRows(home, false).slice(0, 2), ['pin:a', 'picks']);
  assert.deepEqual(discoverRows(home, true).slice(0, 2), ['pin:a', 'pin:b']);
});

test('moving a row keeps the ones that aren’t listed where they were', () => {
  const all = ['continue', 'picks', 'trending', 'airing', 'popularTv', 'anime', 'myList'] as const;
  const listed = ['picks', 'trending', 'airing', 'anime'] as const;
  assert.deepEqual(moveRow([...all], [...listed], 3, 0), ['continue', 'anime', 'picks', 'trending', 'popularTv', 'airing', 'myList']);
  assert.deepEqual(moveRow([...all], [...listed], 1, 1), [...all]);
  // Never past the ends.
  assert.deepEqual(moveRow([...all], [...listed], 0, -1), [...all]);
  assert.deepEqual(moveRow([...all], [...listed], 3, 9), [...all]);
});
