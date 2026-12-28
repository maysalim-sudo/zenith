import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { LibraryItem, UpNextEntry } from '@zenith/api/lib/types';
import { add, canPlan, drop, dropIndex, moveTo, readTonight, strip, summary, takeWatched, ticks, toItem, type TonightItem } from '../src/desktop/tonight/model.ts';
import { upNextRows } from '../src/home/upNext.ts';
import type { UpNextSort } from '../src/store/prefs.ts';

const at = (time: string) => new Date(`2026-12-26T${time}:00`);
const thing = (id: string, minutes: number, more: Partial<TonightItem> = {}): TonightItem => ({ id, mediaType: 'movie', tmdbId: 1, title: id, line: '', art: null, minutes, about: false, ...more });
const episode = (tmdbId: number, season: number, ep: number, more: Partial<TonightItem> = {}) => thing(`tv:${tmdbId}:${season}:${ep}`, 50, { mediaType: 'tv', tmdbId, season, episode: ep, ...more });
const evening = [thing('severance', 53), thing('frieren', 25), thing('bear', 34), thing('past', 106)];
const short5 = thing('short', 5);
const film60 = thing('film', 60);
const ids = (list: { id: string }[]) => list.map((i) => i.id);

test('the evening in the picture', () => {
  const s = strip(evening, 1152);
  assert.deepEqual(s.blocks.map((b) => Math.round(b.width)), [250, 116, 159, 505]);
  assert.deepEqual(s.blocks.map((b) => b.from), [0, 53, 78, 112]);
  assert.equal(s.room, 22);
  assert.equal(summary(evening, at('20:12')), '4 things, 3 h 38 min. You’d finish at 23:50.');
  assert.deepEqual(ticks(s, evening, at('20:12'), 1152).map((t) => t.label), ['20:30', '21:00', '21:30', '22:00', '22:30', '23:00', '23:30', '00:00']);
});

test('one thing, and past midnight', () => {
  assert.equal(summary([evening[0]], at('20:12')), '1 thing, 53 min. You’d finish at 21:05.');
  assert.match(summary(evening, at('22:30')), /finish at 02:08\.$/);
});

test('a 5-minute short is still wide enough to use, and the hour marks stay true', () => {
  const s = strip([short5, film60], 1152);
  assert.equal(s.blocks[0].width, 96);
  // 21:00, 55 minutes into the film that starts at 20:05
  assert.equal(ticks(s, [short5, film60], at('20:00'), 1152).find((t) => t.label === '21:00')!.x, s.blocks[1].x + 55 * 4.8);
});

test('a mark too close to "Now 20:27" isn’t shown', () => {
  assert.equal(ticks(strip([], 1152), [], at('20:27'), 1152)[0].label, '21:00');
});

test('no known length: 45 or 110, and it says about', () => {
  const show = toItem({ tmdbId: 5, mediaType: 'tv', showName: 'Silo', posterPath: null, status: 'watching', progress: { season: 2, episode: 3 } }, undefined);
  const film = toItem({ tmdbId: 6, mediaType: 'movie', showName: 'Dune', posterPath: null, status: 'plan_to_watch', progress: { season: 0, episode: 0 } }, undefined);
  assert.deepEqual([show.minutes, show.about, film.minutes, film.about], [45, true, 110, true]);
  assert.match(summary([show, film], at('20:00')), /^2 things, about 2 h 35 min\./);
});

test('what a title becomes in the plan', () => {
  const show: LibraryItem = { tmdbId: 5, mediaType: 'tv', showName: 'Silo', posterPath: '/p', backdropPath: '/b', runtime: 50, status: 'watching', progress: { season: 2, episode: 3 } };
  const entry = { show, next: { season: 2, episode: 4, name: 'The Harmonium', runtime: 47, stillPath: '/s', aired: true } } as UpNextEntry;
  assert.deepEqual(toItem(show, entry), { id: 'tv:5:2:4', mediaType: 'tv', tmdbId: 5, season: 2, episode: 4, title: 'Silo', line: 'S2 E4 · The Harmonium', art: '/b', minutes: 47, about: false });
  // Nothing known about the next one: the one after where you are.
  assert.equal(toItem(show, undefined).line, 'S2 E4');
  // Before the first season it's season 1, not the specials.
  assert.equal(toItem({ ...show, progress: { season: 0, episode: 0 } }, undefined).id, 'tv:5:1:1');
  const film = toItem({ ...show, mediaType: 'movie', showName: 'Past Lives', runtime: 106, year: 2023 }, undefined);
  assert.deepEqual([film.id, film.line, film.minutes], ['movie:5', 'Movie · 2023', 106]);
});

test('the same episode twice stays once; a later episode of the show may follow', () => {
  const list = add(add([], episode(1, 2, 7)), episode(1, 2, 7));
  assert.equal(list.length, 1);
  assert.deepEqual(ids(add(list, episode(1, 2, 8))), ['tv:1:2:7', 'tv:1:2:8']);
});

test('watched ones leave: an episode at or before where you are, a film that’s watched', () => {
  const lib = (more: Partial<LibraryItem>): LibraryItem => ({ tmdbId: 1, mediaType: 'tv', showName: '', posterPath: null, status: 'watching', progress: { season: 2, episode: 7 }, ...more });
  const list = [episode(1, 2, 7), episode(1, 2, 8), episode(1, 1, 9), episode(1, 3, 1)];
  assert.deepEqual(ids(takeWatched(list, [lib({})])), ['tv:1:2:8', 'tv:1:3:1']);
  const film = thing('movie:9', 100, { tmdbId: 9 });
  assert.deepEqual(takeWatched([film], [lib({ mediaType: 'movie', tmdbId: 9, isWatched: true })]), []);
  assert.deepEqual(takeWatched([film], [lib({ mediaType: 'movie', tmdbId: 9 })]), [film]);
  // The library isn't there yet: everything stays.
  assert.equal(takeWatched(list, []).length, 4);
});

test('a film you’ve seen can be planned again, and stays', () => {
  const seen: LibraryItem = { tmdbId: 9, mediaType: 'movie', showName: 'Heat', posterPath: null, status: 'completed', isWatched: true, progress: { season: 0, episode: 0 } };
  assert.ok(canPlan(seen));
  const list = [toItem(seen, undefined)];
  assert.equal(takeWatched(list, [seen]).length, 1);
  assert.equal(canPlan({ ...seen, mediaType: 'tv' }), false);
});

test('no room shown under 15 minutes, or when the evening is wider than the strip', () => {
  assert.equal(strip([thing('a', 100)], 480 + 14 * 4.8).room, null);
  assert.equal(strip([thing('a', 100)], 480 + 15 * 4.8).room, 15);
  assert.equal(strip(evening, 600).room, null);
  // Marks go on to the end of the evening, further than what's in view.
  assert.equal(ticks(strip(evening, 600), evening, at('20:12'), 600).at(-1)!.label, '23:30');
});

test('moving and taking off', () => {
  assert.deepEqual(ids(moveTo(evening, 'severance', 3)), ['frieren', 'bear', 'past', 'severance']);
  assert.deepEqual(ids(moveTo(evening, 'past', 0)), ['past', 'severance', 'frieren', 'bear']);
  assert.equal(moveTo(evening, 'severance', -1), evening);
  assert.equal(moveTo(evening, 'past', 9), evening);
  assert.deepEqual(ids(drop(evening, 'bear')), ['severance', 'frieren', 'past']);
});

test('a dragged block changes places once it’s half over the next', () => {
  // The others, without 'frieren' (120 wide, starting at 254.4).
  const others = strip([evening[0], evening[2], evening[3]], 1152);
  const from = strip(evening, 1152).blocks[1].x;
  assert.equal(dropIndex(others, from), 1);
  assert.equal(dropIndex(others, from + 34 * 4.8 * 0.45), 1);
  assert.equal(dropIndex(others, from + 34 * 4.8 * 0.55), 2);
  assert.equal(dropIndex(others, 53 * 4.8 * 0.45), 0);
  assert.equal(dropIndex(others, 5000), 3);
  assert.equal(dropIndex(others, -50), 0);
});

test('what was saved is read back; anything broken is left out', () => {
  assert.deepEqual(readTonight(JSON.stringify([evening[0], { id: 4 }, null])), [evening[0]]);
  assert.deepEqual(readTonight('nonsense'), []);
  assert.deepEqual(readTonight('{"a":1}'), []);
});

test('Up next: shows in the order asked for, films after them', () => {
  const show = (showName: string, more: Partial<UpNextEntry>, seen = ''): UpNextEntry => ({ show: { tmdbId: showName.length, mediaType: 'tv', showName, lastWatchedAt: seen } as LibraryItem, remaining: 1, totalEpisodes: 1, next: null, ...more }) as UpNextEntry;
  const film = (showName: string, createdAt: string) => ({ tmdbId: 90 + showName.length, mediaType: 'movie', showName, createdAt }) as LibraryItem;
  const shows = [show('Silo', { remaining: 8 }, '2026-01-02'), show('Andor', { remaining: 2 }, '2026-01-09')];
  const films = [film('Heat', '2026-01-01'), film('Alien', '2026-02-01')];
  const names = (kind: 'all' | 'tv' | 'movie', sort: UpNextSort, first: 'tv' | 'movie' = 'tv') => upNextRows(shows, films, kind, sort, first).map((r) => r.item.showName);
  assert.deepEqual(names('all', 'recent'), ['Andor', 'Silo', 'Alien', 'Heat']);
  assert.deepEqual(names('tv', 'left'), ['Andor', 'Silo']);
  assert.deepEqual(names('movie', 'title'), ['Alien', 'Heat']);
  // By name everything stands together.
  assert.deepEqual(names('all', 'title'), ['Alien', 'Andor', 'Heat', 'Silo']);
  // Settings can put films first.
  assert.deepEqual(names('all', 'recent', 'movie'), ['Alien', 'Heat', 'Andor', 'Silo']);
});
