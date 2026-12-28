import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { TvDetails } from '@zenith/api/lib/types';
import { addMenu, asideWidth, episodeMenu, firstShown, pageMenu, showStatus, tabsFit, titleFacts } from '../src/desktop/title/model.ts';

const show = (o: Partial<TvDetails> = {}) =>
  ({ tmdbId: 1, mediaType: 'tv', title: 'Severance', year: 2022, genres: ['Drama', 'Mystery', 'Sci-Fi'], networks: ['Apple TV'], runtime: 50, status: 'Returning Series', nextToAir: null, lastAired: { season: 2, episode: 10 }, ...o }) as TvDetails;

test('the line under the title', () => {
  assert.equal(titleFacts(show()), '2022 · Drama, Mystery · Apple TV · Returning');
  assert.equal(titleFacts(show({ status: 'Canceled', networks: [] })), '2022 · Drama, Mystery · Cancelled');
  assert.equal(titleFacts({ ...show(), mediaType: 'movie', runtime: 106, networks: undefined, status: 'Released' } as never), '2022 · Drama, Mystery · 1 h 46 min');
  assert.equal(titleFacts(show({ year: null, genres: [], networks: [], status: undefined })), '');
});

test('where a show stands', () => {
  assert.equal(showStatus(show()), 'Returning, no date yet');
  assert.equal(showStatus(show({ nextToAir: { season: 3, episode: 1, airDate: '2027-01-12' } })), 'Returning');
  assert.equal(showStatus(show({ status: 'Ended' })), 'Ended');
  assert.equal(showStatus(show({ status: 'In Production' })), 'In production');
  assert.equal(showStatus(show({ status: undefined })), null);
});

test('season tabs only when all of them fit', () => {
  assert.equal(tabsFit(['Season 1', 'Season 2'], 500), true);
  assert.equal(tabsFit(Array.from({ length: 20 }, (_, i) => `Season ${i + 1}`), 780), false);
  assert.equal(tabsFit(['Season 1', 'Season 2'], 120), false);
});

test('the right column makes way in a small window', () => {
  assert.equal(asideWidth(1208), 316);
  assert.equal(asideWidth(1000), 268);
  assert.equal(asideWidth(844), null);
});

test('an episode’s menu says what can be done', () => {
  const ids = (o: Parameters<typeof episodeMenu>[1]) => episodeMenu('S2 E7', o).map((i) => i.id);
  assert.deepEqual(ids({ aired: true, tickable: true, watched: false }), ['play', 'open', 'tick']);
  assert.deepEqual(ids({ aired: false, tickable: false, watched: false }), ['open']);
  assert.equal(episodeMenu('S2 E7', { aired: true, tickable: true, watched: true }).at(-1)!.label, 'Unmark from S2 E7');
});

test('the page’s menu leaves out what the page already has, and offers the start when you’re in the middle', () => {
  const item = { tmdbId: 1, mediaType: 'tv', showName: 'Severance', status: 'watching', progress: { season: 2, episode: 6 } } as never;
  const ids = (o: Partial<Parameters<typeof pageMenu>[0]>) => pageMenu({ item, next: undefined, started: false, ...o }).map((i) => i.id);
  assert.deepEqual(ids({}).filter((i) => i !== 'window'), ['watched', 'move', 'rating', 'copy', 'remove']);
  assert.equal(ids({ started: true })[0], 'start');
  assert.deepEqual(ids({ item: null }).filter((i) => i !== 'window'), ['copy']);
  assert.ok(pageMenu({ item, next: undefined, started: false }).every((i) => !i.keys));
});

test('adding says which shelf', () => {
  assert.deepEqual(addMenu('tv').map((i) => i.id), ['add:watching', 'add:plan_to_watch', 'add:completed']);
  assert.deepEqual(addMenu('movie').map((i) => i.label), ['Plan to watch', 'Watched']);
});

test('a season opens a little before your next episode; the rest is one click away', () => {
  assert.equal(firstShown(7, null), 4);
  assert.equal(firstShown(5, null), 1);
  assert.equal(firstShown(900, null), 897);
  assert.equal(firstShown(null, null), 1);
  // An episode that was asked for is never hidden.
  assert.equal(firstShown(9, 2), 1);
  assert.equal(firstShown(9, 8), 5);
});
