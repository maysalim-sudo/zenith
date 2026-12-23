import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addRecent, browseTypes, browseUrl, MAX_RECENT, narrow, NO_FILTERS, sortResults } from '../src/lib/searchFilters.ts';

const tv = { mediaType: 'tv' as const, year: 2020, rating: 8, genreIds: [18], language: 'ko' };
const film = { mediaType: 'movie' as const, year: 2001, rating: 5, genreIds: [28], language: 'en' };

test('typed results are narrowed by kind, year, rating, language and genre', () => {
  const run = (f: object, kind = 'all' as const) => narrow([tv, film], kind, { ...NO_FILTERS, ...f });
  assert.deepEqual(run({}), [tv, film]);
  assert.deepEqual(run({ year: 2001 }), [film]);
  assert.deepEqual(run({ rating: 7 }), [tv]);
  assert.deepEqual(run({ language: 'ko' }), [tv]);
  assert.deepEqual(run({ genre: 'action' }), [film]);
  assert.deepEqual(narrow([tv, film], 'movie', NO_FILTERS), [film]);
  assert.deepEqual(narrow([tv, { ...tv, isAnime: true }], 'anime', NO_FILTERS), [{ ...tv, isAnime: true }]);
});

test('a missing language or genre never hides a result', () => {
  const bare = { mediaType: 'tv' as const, year: null, rating: null };
  assert.deepEqual(narrow([bare], 'all', { ...NO_FILTERS, language: 'ko', genre: 'drama' }), [bare]);
});

test('sorting by rating and newest, best match left alone', () => {
  assert.deepEqual(sortResults([film, tv], 'rating'), [tv, film]);
  assert.deepEqual(sortResults([film, tv], 'newest'), [tv, film]);
  assert.deepEqual(sortResults([film, tv], 'best'), [film, tv]);
});

test('browse asks only the kinds that can match, with their own genre numbers', () => {
  assert.deepEqual(browseTypes('all', NO_FILTERS), ['tv', 'movie']);
  assert.deepEqual(browseTypes('all', { ...NO_FILTERS, genre: 'horror' }), ['movie']);
  assert.deepEqual(browseTypes('all', { ...NO_FILTERS, status: 'airing' }), ['tv']);
  assert.equal(browseUrl('movie', 'all', { ...NO_FILTERS, genre: 'action', year: 2001, sort: 'rating' }, 2), '/catalog/browse?type=movie&sort=top&page=2&genre=28&year=2001');
  assert.equal(browseUrl('tv', 'anime', NO_FILTERS, 1), '/catalog/browse?type=tv&sort=popular&page=1&genre=16&country=JP');
});

test('recent searches: newest first, once, capped', () => {
  assert.deepEqual(addRecent(['Severance'], 'severance'), ['severance']);
  assert.deepEqual(addRecent(['a1'], ' b '), ['a1']);
  assert.equal(addRecent(Array.from({ length: 20 }, (_, i) => `s${i}`), 'new').length, MAX_RECENT);
});
