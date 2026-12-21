import { test } from 'node:test';
import assert from 'node:assert/strict';
import { continueItems, thisWeek } from '../src/home/continue.ts';

const show = (tmdbId: number, name: string) => ({ tmdbId, mediaType: 'tv' as const, showName: name, posterPath: `/${name}.jpg`, status: 'watching' as const, progress: { season: 1, episode: 0 } });
const pos = (tmdbId: number, updatedAt: string, extra = {}) => ({ _id: `p${tmdbId}`, tmdbId, mediaType: 'tv' as const, season: 1, episode: 2, seconds: 600, duration: 1800, updatedAt, ...extra });
const manga = (url: string, at: number) => ({
  chapterUrl: `${url}/ch-3`,
  chapterName: 'Chapter 3',
  page: 2,
  readChapters: [],
  at,
  title: { source: 'mangaread' as const, url, name: `Manga ${url.slice(-1)}`, cover: null, genres: [] },
});

test('continue mixes shows and manga, newest first', () => {
  const items = continueItems(
    [pos(1, '2026-12-20T10:00:00Z'), pos(2, '2026-12-18T10:00:00Z')],
    [show(1, 'Severance'), show(2, 'Dark')],
    [manga('https://m.test/a', Date.parse('2026-12-19T10:00:00Z'))]
  );
  assert.deepEqual(items.map((i) => i.key), ['watch:tv:1', 'read:https://m.test/a', 'watch:tv:2']);
  const first = items[0];
  assert.equal(first.kind === 'watch' && first.title, 'Severance');
  assert.equal(first.kind === 'watch' && first.episode, 2);
});

test('a place for something not in the library is left out (no name or poster to show)', () => {
  assert.deepEqual(continueItems([pos(9, '2026-12-20T10:00:00Z')], [], []), []);
});

test('continue keeps at most 12', () => {
  const many = Array.from({ length: 20 }, (_, i) => manga(`https://m.test/${i}`, i));
  assert.equal(continueItems([], [], many).length, 12);
});

test('new this week: today and the next 6 days, soonest first', () => {
  const ep = (airDate: string, n: number) => ({ tmdbId: 1, showName: 'X', posterPath: null, season: 1, episode: n, name: `E${n}`, airDate, stillPath: null, isPremiere: false, isFinale: false });
  const out = thisWeek([ep('2026-12-28', 4), ep('2026-12-21', 1), ep('2026-12-27', 3), ep('2026-12-20', 0), ep('2026-12-23', 2)], '2026-12-21');
  assert.deepEqual(out.map((e) => e.episode), [1, 2, 3]);
});
