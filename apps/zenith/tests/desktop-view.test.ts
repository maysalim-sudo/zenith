import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { LibraryItem, UpNextEntry } from '@zenith/api/lib/types';
import { addedLabel, cardLine, clock, FIRST_VIEW, genresOn, gridColumns, isNew, kindsOn, lengthLabel, minutesLeft, shelfItems, sortBy, type ShelfView } from '../src/desktop/library/view.ts';

let id = 0;
const item = (showName: string, extra: Partial<LibraryItem> = {}): LibraryItem => ({
  tmdbId: ++id,
  mediaType: 'tv',
  showName,
  posterPath: null,
  status: 'watching',
  progress: { season: 1, episode: 0 },
  ...extra,
});
const film = (name: string, extra: Partial<LibraryItem> = {}) => item(name, { mediaType: 'movie', ...extra });
const entry = (extra: Partial<UpNextEntry>): UpNextEntry => ({
  show: item('Show', { runtime: 50 }),
  status: 'watching',
  progress: { season: 2, episode: 6 },
  next: { season: 2, episode: 7, aired: true },
  nextToAir: null,
  remaining: 4,
  totalEpisodes: 19,
  seasonEpisodeCount: 10,
  ...extra,
});
const day = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const v: ShelfView = FIRST_VIEW;
const none = new Set<string>();
const names = (items: LibraryItem[], view: Partial<ShelfView>, left = new Map<string, number>(), hidden = none) =>
  shelfItems(items, 'watching', { ...v, ...view }, left, hidden).map((i) => i.showName);

test('only what is on this shelf', () => {
  assert.deepEqual(names([item('A'), item('B', { status: 'paused' })], {}), ['A']);
});

test('anime is its own kind: not in Shows, in All', () => {
  const items = [item('Andor'), item('Frieren', { isAnime: true }), film('Dune'), film('Akira', { isAnime: true })];
  const by = (kind: ShelfView['kind']) => names(items, { kind, sort: 'title', desc: false });
  assert.deepEqual(by('all'), ['Akira', 'Andor', 'Dune', 'Frieren']);
  assert.deepEqual(by('tv'), ['Andor']);
  assert.deepEqual(by('anime'), ['Akira', 'Frieren']);
  assert.deepEqual(by('movie'), ['Akira', 'Dune']);
});

test('only the kinds that are there can be picked', () => {
  assert.deepEqual(kindsOn([item('Andor'), item('Frieren', { isAnime: true })]), ['all', 'tv', 'anime']);
  assert.deepEqual(kindsOn([film('Dune')]), ['all', 'movie']);
});

test('titles without a value come last, both ways up', () => {
  const items = [item('No year', { year: null }), item('Old', { year: 1999 }), item('New', { year: 2025 })];
  assert.deepEqual(names(items, { sort: 'year', desc: true }), ['New', 'Old', 'No year']);
  assert.deepEqual(names(items, { sort: 'year', desc: false }), ['Old', 'New', 'No year']);
});

test('titles sort as people read them', () => {
  const items = ['Silo 10', 'élite', 'Silo 2', 'Elite Squad', 'Zoo'].map((n) => item(n));
  assert.deepEqual(names(items, { sort: 'title', desc: false }), ['élite', 'Elite Squad', 'Silo 2', 'Silo 10', 'Zoo']);
});

test('last watched: a title just added counts from when it was added', () => {
  const items = [item('Old', { lastWatchedAt: '2026-01-01T00:00:00Z' }), item('Just added', { createdAt: '2026-05-01T00:00:00Z' }), item('Today', { lastWatchedAt: '2026-06-01T00:00:00Z' })];
  assert.deepEqual(names(items, { sort: 'watched', desc: true }), ['Today', 'Just added', 'Old']);
});

test('a show is as long as all its episodes, a film as long as it is', () => {
  const items = [item('Show', { totalEpisodes: 10, runtime: 50 }), film('Long film', { runtime: 200 }), film('Short film', { runtime: 80 })];
  assert.deepEqual(names(items, { sort: 'length', desc: false }), ['Short film', 'Long film', 'Show']);
});

test('fewest episodes left first; not known last', () => {
  const items = [item('Many'), item('Unknown'), item('One')];
  const left = new Map([[`tv:${items[0].tmdbId}`, 12], [`tv:${items[2].tmdbId}`, 1]]);
  assert.deepEqual(names(items, { sort: 'left', desc: false }, left), ['One', 'Many', 'Unknown']);
});

test('genre, year, rating and words narrow it down together', () => {
  const items = [
    item('Severance', { genres: ['Drama', 'Mystery'], year: 2022, rating: 10 }),
    item('Silo', { genres: ['Drama'], year: 2023, rating: 8 }),
    item('Andor', { genres: ['Drama'], year: 2022, rating: null }),
  ];
  assert.deepEqual(names(items, { genre: 'Mystery' }), ['Severance']);
  assert.deepEqual(names(items, { year: 2022, minRating: 8 }), ['Severance']);
  assert.deepEqual(names(items, { minRating: 8, sort: 'title', desc: false }), ['Severance', 'Silo']);
  assert.deepEqual(names(items, { text: ' sil' }), ['Silo']);
  assert.deepEqual(names([item('Shōgun')], { text: 'shogun' }), ['Shōgun']);
});

test('the genres on a shelf, each once, in order', () => {
  assert.deepEqual(genresOn([item('A', { genres: ['War', 'Drama'] }), item('B', { genres: ['Drama'] })]), ['Drama', 'War']);
});

test('the same column again turns it round; a new column starts its usual way', () => {
  assert.equal(sortBy({ ...v, sort: 'title', desc: false }, 'title').desc, true);
  assert.equal(sortBy({ ...v, sort: 'title', desc: true }, 'year').desc, true); // newest first
  assert.equal(sortBy({ ...v, sort: 'year', desc: true }, 'title').desc, false); // A first
});

test('what a card says', () => {
  const show = item('Severance', { totalEpisodes: 19, progress: { season: 2, episode: 6, totalEpisodesWatched: 15 } });
  assert.equal(cardLine(show, entry({})), 'S2 E7 · 4 left');
  assert.equal(cardLine(show, entry({ status: 'waiting', next: null, remaining: 0 })), 'Up to date');
  const soon = day(3);
  const weekday = new Date(`${soon}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' });
  assert.equal(cardLine(show, entry({ status: 'waiting', next: null, remaining: 0, nextToAir: { season: 3, episode: 1, airDate: soon } })), `Next: ${weekday}`);
  assert.equal(cardLine(show, entry({ next: null, remaining: 0, nextToAir: { season: 3, episode: 1, airDate: day(1) } })), 'Next: tomorrow');
  assert.equal(cardLine(show, undefined), '15 of 19 watched');
  assert.equal(cardLine({ ...show, status: 'waiting' }, undefined), 'Up to date');
  assert.equal(cardLine({ ...show, status: 'completed' }, undefined), '19 episodes');
  assert.equal(cardLine({ ...show, status: 'plan_to_watch', progress: { season: 1, episode: 0 } }, undefined), '19 episodes');
  assert.equal(cardLine(film('Past Lives', { year: 2023 }), undefined), '2023');
  assert.equal(cardLine(film('Untitled', { year: null }), undefined), 'Movie');
});

test('New: the next episode came out in the last week', () => {
  const next = (airDate: string) => ({ season: 2, episode: 7, aired: true, airDate });
  assert.equal(isNew(entry({ next: next(day(-6)) })), true);
  assert.equal(isNew(entry({ next: next(day(-8)) })), false);
  assert.equal(isNew(entry({ next: null })), false);
  assert.equal(isNew(undefined), false);
});

test('clock', () => assert.deepEqual([45, 60, 222].map(clock), ['45 min', '1 h', '3 h 42 min']));

test('time left: the next episode at its own length, the rest at the usual one', () => {
  assert.equal(minutesLeft(entry({ next: { season: 2, episode: 7, aired: true, runtime: 72 } })), 72 + 3 * 50);
  assert.equal(minutesLeft(entry({ show: item('No length') })), null);
  assert.equal(minutesLeft(entry({ remaining: 0, next: null })), 0);
});

test('how long, in a list', () => {
  assert.equal(lengthLabel(film('Dune', { runtime: 167 })), '2 h 47 min');
  assert.equal(lengthLabel(item('One', { totalEpisodes: 1 })), '1 episode');
  assert.equal(lengthLabel(film('No length')), '');
});

test('when it was added', () => {
  const now = new Date(2026, 11, 26, 9);
  assert.equal(addedLabel(new Date(2026, 11, 26, 1).toISOString(), now), 'Today');
  assert.equal(addedLabel(new Date(2026, 11, 25, 23).toISOString(), now), 'Yesterday');
  assert.match(addedLabel(new Date(2024, 4, 3).toISOString(), now), /2024/);
  assert.doesNotMatch(addedLabel(new Date(2026, 4, 3).toISOString(), now), /2026/);
  assert.equal(addedLabel(undefined, now), '');
});

test('a title being removed is already gone from the shelf', () => {
  const a = item('A');
  assert.deepEqual(names([a, item('B')], {}, new Map(), new Set([`tv:${a.tmdbId}`])), ['B']);
});

test('posters fill the shelf from edge to edge, never closer than 16', () => {
  const g = gridColumns(820, 122);
  assert.deepEqual([g.columns, Math.round(g.gap * 10) / 10, g.poster], [6, 17.6, 122]);
  for (const width of [300, 640, 777, 1160, 2000])
    for (const size of [100, 122, 160, 200]) {
      const c = gridColumns(width, size);
      assert.ok(c.gap >= 16 && c.gap <= 28 && c.poster >= size, `${width}/${size}`);
      if (c.columns > 1) assert.ok(Math.abs(c.columns * c.poster + (c.columns - 1) * c.gap - width) < 0.01, `${width}/${size} leaves room`);
    }
  assert.equal(gridColumns(300, 200).columns, 1);
  assert.equal(gridColumns(0, 122).columns, 1);
});
