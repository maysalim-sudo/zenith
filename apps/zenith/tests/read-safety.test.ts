import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canShow, isAdult, isBlocked } from '../src/read/sources/safety.ts';
import { SITES } from '../src/read/sources/sites.ts';

test('blocked genres are blocked on every site', () => {
  assert.equal(isBlocked(['Action', 'Lolicon']), true);
  assert.equal(isBlocked(['shotacon-genre']), true);
  assert.equal(isBlocked(['lolicon-genre']), true);
  assert.equal(isBlocked(['Action']), false);
  assert.equal(isBlocked([]), false);
});

test('adult gate', () => {
  assert.equal(isAdult(['Smut'], 'mangaread'), true);
  assert.equal(isAdult(['Ecchi'], 'manhwatop'), true);
  assert.equal(isAdult(['smut-manga-genre'], 'mangagg'), true);
  assert.equal(isAdult(['Action', 'Fantasy'], 'kissmanga'), false);
  assert.equal(canShow({ genres: ['Smut'], source: 'mangagg' }, false), false);
  assert.equal(canShow({ genres: ['Smut'], source: 'mangagg' }, true), true);
  assert.equal(canShow({ genres: ['Action'], source: 'mangagg' }, false), true);
});

test('blocked title has no chapters', () => {
  assert.equal(canShow({ genres: ['Lolicon'], source: 'mangagg' }, true), false);
});

test('the switch never unblocks', () => {
  for (const site of SITES) {
    assert.equal(canShow({ genres: ['Shotacon'], source: site.id }, true), false, site.id);
    assert.equal(canShow({ genres: ['Lolicon'], source: site.id }, false), false, site.id);
  }
});

test('the five sites come first, in the order Salim gave them', () => {
  assert.deepEqual(SITES.slice(0, 5).map((s) => s.id), ['ravenscans', 'kissmanga', 'mangagg', 'manhwatop', 'mangaread']);
  assert.equal(new Set(SITES.map((s) => s.id)).size, SITES.length, 'each site once');
  for (const s of SITES) assert.match(s.base, /^https:\/\/[^/]+$/);
});

test('every way the sites write 18+ counts as adult', () => {
  for (const g of ['R-18', '+18', '+19', '18+', '19+']) assert.equal(canShow({ source: 'kissmanga', genres: [g] }, false), false, g);
});
