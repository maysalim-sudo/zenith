import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchSafe } from '../src/read/sources/safety.ts';
import { SITES } from '../src/read/sources/sites.ts';

test('the Search tab leaves out hentai and adult school titles, keeps the rest', () => {
  const source = SITES.find((s) => !s.adult)!.id;
  const t = (genres: string[]) => ({ genres, source });
  assert.equal(searchSafe(t(['Action', 'School Life']), true), true);
  assert.equal(searchSafe(t(['Ecchi', 'Comedy']), true), true);
  assert.equal(searchSafe(t(['Hentai']), true), false);
  assert.equal(searchSafe(t(['Adult', 'School Life']), true), false);
  assert.equal(searchSafe(t(['Lolicon']), true), false);
});
