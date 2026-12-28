import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CatalogItem } from '@zenith/api/lib/types';
import { DEFAULT_QUERY } from '../src/read/sources/filters.ts';
import { PRESETS } from '../src/watch/lib/browse.ts';
import {
  allowed, changed, discoverUrl, foundLine, foundMenu, fromPin, genresOf, heading, HOME, mangaHref, mangaMenu, mode, narrowed,
  pageOf, quickPicks, readManga, readView, rowsFor, toHref, toPin, withKind, type DiscoverView,
} from '../src/desktop/discover/model.ts';

const view = (v: Partial<Omit<DiscoverView, 'filters'>> & { filters?: Partial<DiscoverView['filters']> } = {}): DiscoverView => ({ ...HOME, ...v, filters: { ...HOME.filters, ...v.filters } });
const params = (href: string) => Object.fromEntries(new URLSearchParams(href.split('?')[1] ?? ''));

test('nothing chosen is home, a filter or order is a filtered list, words are a search', () => {
  assert.equal(mode(HOME), 'home');
  assert.equal(mode(view({ kind: 'movie' })), 'home');
  assert.equal(mode(view({ filters: { year: 2024 } })), 'filtered');
  assert.equal(mode(view({ filters: { sort: 'rating' } })), 'filtered');
  assert.equal(mode(view({ tag: 'ecchi' })), 'filtered');
  assert.equal(mode(view({ words: ' dune ', filters: { year: 2024 } })), 'words');
  assert.equal(mode(view({ words: '  ' })), 'home');
});

test('every quick pick can be opened and pinned again unchanged', () => {
  for (const p of PRESETS) assert.deepEqual(toPin(fromPin(p.filter)), p.filter, p.id);
  const other = { type: 'tv' as const, country: null, genre: 10764, sort: 'top' as const };
  assert.deepEqual(toPin(fromPin(other)), other);
});

test('a pin can’t hold a year, rating, language, status, words or manga', () => {
  assert.ok(toPin(view({ filters: { genre: 18 } })));
  for (const f of [{ year: 2024 }, { rating: 7 }, { language: 'ko' }, { status: 'ended' as const }]) assert.equal(toPin(view({ filters: f })), null);
  assert.equal(toPin(view({ words: 'dune' })), null);
  assert.equal(toPin(view({ kind: 'manga' })), null);
});

test('changing kind keeps what the other kind has too', () => {
  const v = view({ filters: { genre: 10759, country: 'KR', year: 2024, rating: 7, status: 'airing' } });
  assert.deepEqual(withKind(v, 'movie').filters, { ...v.filters, genre: 28, status: null });
  assert.equal(withKind(withKind(v, 'movie'), 'tv').filters.genre, 10759);
  assert.equal(withKind(view({ filters: { genre: 10764 } }), 'movie').filters.genre, null);
  assert.equal(withKind(view({ filters: { genre: 18 } }), 'movie').filters.genre, 18);
});

test('all kinds at once only stands with words', () => {
  assert.equal(pageOf(view({ kind: 'all', words: 'dune' })).kind, 'all');
  assert.equal(pageOf(view({ kind: 'all' })).kind, 'tv');
});

test('adult tags and picks are gone while adult titles are off', () => {
  assert.ok(!quickPicks(false).some((p) => p.id === 'hentai'));
  assert.ok(quickPicks(true).some((p) => p.id === 'hentai'));
  assert.equal(allowed(view({ tag: 'hentai' }), false).tag, null);
  assert.equal(allowed(view({ tag: 'hentai' }), true).tag, 'hentai');
  assert.equal(allowed(view({ tag: 'ecchi' }), false).tag, 'ecchi');
});

test('the address holds the page, and nonsense in it is left out', () => {
  assert.equal(toHref(HOME), '/find');
  const v = view({ kind: 'movie', words: 'a & b', tag: 'ecchi', filters: { genre: 27, country: 'KR', language: 'ko', year: 2024, rating: 7, sort: 'newest' } });
  assert.deepEqual(readView(params(toHref(v))), v);
  assert.deepEqual(readView({ kind: 'nope', genre: '999999', year: 'x', rating: '-3', sort: 'worst', tag: 'zzz', country: 'korea', status: '1', language: '<b>' }), HOME);
});

test('what the server is asked', () => {
  const v = view({ kind: 'movie', filters: { genre: 27, country: 'KR', language: 'ko', year: 2024, rating: 7, status: 'ended', sort: 'rating' } });
  assert.equal(discoverUrl(v, 2, false), '/catalog/browse?type=movie&sort=top&page=2&genre=27&country=KR&language=ko&year=2024&rating=7');
  assert.equal(discoverUrl(view({ tag: 'hentai', filters: { status: 'airing' } }), 1, true), '/catalog/browse?type=tv&sort=popular&page=1&status=airing&tag=hentai&adult=1');
  assert.equal(discoverUrl(HOME, 1, false), '/catalog/browse?type=tv&sort=popular&page=1');
});

test('typed results are narrowed here, and a field the server left out hides nothing', () => {
  const item = (o: Partial<CatalogItem>): CatalogItem => ({ tmdbId: 1, mediaType: 'tv', title: 'x', posterPath: null, backdropPath: null, overview: '', year: 2024, rating: 8, genreIds: [10759], language: 'ko', ...o });
  const list = [item({}), item({ tmdbId: 2, mediaType: 'movie', genreIds: [28], year: 2020 }), item({ tmdbId: 3, genreIds: undefined, language: null, rating: 6 })];
  const ids = (v: DiscoverView) => narrowed(list, v).map((i) => i.tmdbId);
  assert.deepEqual(ids(view({ kind: 'all', words: 'x' })), [1, 2, 3]);
  assert.deepEqual(ids(view({ kind: 'all', words: 'x', filters: { genre: 10759 } })), [1, 2, 3]);
  assert.deepEqual(ids(view({ kind: 'tv', words: 'x' })), [1, 3]);
  assert.deepEqual(ids(view({ kind: 'all', words: 'x', filters: { rating: 7, language: 'ko' } })), [1, 2]);
  assert.deepEqual(ids(view({ kind: 'all', words: 'x', filters: { year: 2024 } })), [1, 3]);
  assert.deepEqual(ids(view({ kind: 'all', words: 'x', filters: { sort: 'rating' } })), [1, 2, 3]);
  assert.deepEqual(ids(view({ kind: 'all', words: 'x', filters: { sort: 'newest' } })), [1, 3, 2]);
});

test('the heading says what the list is', () => {
  assert.equal(heading(HOME), 'Popular shows');
  assert.equal(heading(view({ kind: 'movie' })), 'Popular movies');
  assert.equal(heading(fromPin(PRESETS[0].filter)), 'K-dramas');
  assert.equal(heading(view({ kind: 'movie', filters: { sort: 'rating', country: 'KR', genre: 27, year: 2024, rating: 7, language: 'ko' } })), 'Top rated Korean horror movies from 2024, rated 7 or more, in Korean');
  assert.equal(heading(view({ filters: { status: 'ended', sort: 'newest' } })), 'New shows that have ended');
  assert.equal(heading(view({ words: ' dune ' })), 'Results for “dune”');
});

test('genres offered: those of the kind, or the ones both have', () => {
  assert.ok(genresOf('tv').some((g) => g.label === 'Reality'));
  assert.ok(genresOf('movie').some((g) => g.label === 'Thriller'));
  const labels = genresOf('all').map((g) => g.label);
  assert.ok(labels.includes('Horror') && labels.includes('Drama') && !labels.includes('Reality'));
  assert.deepEqual(labels, [...labels].sort());
});

test('Clear is there when something can be cleared', () => {
  assert.equal(changed(HOME), false);
  assert.equal(changed(view({ kind: 'movie' })), false);
  assert.equal(changed(view({ words: 'x' })), true);
  assert.equal(changed(view({ filters: { sort: 'newest' } })), true);
});

test('under a poster: the year, and your shelf or its rating', () => {
  assert.equal(foundLine({ year: 2022, rating: 8.44 }, 'watching'), '2022 · Watching');
  assert.equal(foundLine({ year: 2024, rating: 8.44 }), '2024 · 8.4');
  assert.equal(foundLine({ year: null, rating: 0 }), '');
});

test('right-click on a title you don’t have', () => {
  const ids = (m: { id: string }[]) => m.map((i) => i.id);
  const show = foundMenu({ mediaType: 'tv', year: 2024 }, 2026);
  assert.deepEqual(ids(show), ['play', 'tonight', 'open', 'window', 'add', 'copy']);
  assert.deepEqual(ids(show[4].sub!), ['add:watching', 'add:plan_to_watch', 'add:completed']);
  assert.deepEqual(foundMenu({ mediaType: 'movie', year: 2024 }, 2026)[4].sub!.map((i) => i.label), ['Plan to watch', 'Watched']);
  // Not out yet, or nobody knows when: nothing to play.
  assert.deepEqual(ids(foundMenu({ mediaType: 'movie', year: 2027 }, 2026)), ['open', 'window', 'add', 'copy']);
  assert.deepEqual(ids(foundMenu({ mediaType: 'movie', year: null }, 2026)), ['open', 'window', 'add', 'copy']);
});

test('manga: its filters are in the address too', () => {
  const mine = DEFAULT_QUERY.sites;
  assert.equal(mangaHref({ ...DEFAULT_QUERY, sites: mine }, mine), '/find?kind=manga');
  const q = { text: 'solo', genres: ['Action', 'Sci-fi'], types: ['Manhwa'], status: 'completed' as const, sort: 'rating' as const, sites: [mine[1]] };
  assert.deepEqual(readManga(params(mangaHref(q, mine)), mine), q);
  // Sites switched off since, blocked genres and nonsense are dropped.
  const odd = readManga({ kind: 'manga', sites: 'toongod,nope', genres: 'Lolicon|Action', types: 'Novel', status: 'x', sort: 'y' }, mine);
  assert.deepEqual(odd, { ...DEFAULT_QUERY, genres: ['Action'], sites: mine });
});

test('the rows chosen in Settings, for one kind at a time', () => {
  const kdrama = { id: 'k', filter: PRESETS[0].filter };
  const films = { id: 'f', filter: PRESETS[2].filter };
  const adult = { id: 'h', filter: PRESETS.find((p) => p.id === 'hentai')!.filter };
  const home = { rows: ['continue', 'pin:k', 'picks', 'trending', 'pin:f', 'airing', 'popularTv', 'popularMovies', 'anime', 'myList', 'pin:h', 'pin:gone'] as never, hidden: ['airing'] as never, pinned: [kdrama, films, adult] };
  // Where you stopped is on Tonight, your library in the sidebar, and the popular titles are the long list below.
  assert.deepEqual(rowsFor(home, 'tv', false), [
    { id: 'pin:k', label: 'K-dramas', filter: kdrama.filter },
    { id: 'picks' },
    { id: 'trending', label: 'Trending', list: 'trending-tv' },
    { id: 'anime', label: 'Anime', list: 'anime' },
  ]);
  assert.deepEqual(rowsFor(home, 'movie', false).map((r) => r.id), ['picks', 'trending', 'pin:f']);
  assert.ok(rowsFor(home, 'tv', true).some((r) => r.id === 'pin:h'));
});

test('right-click on a manga', () => {
  const one = mangaMenu([{ source: 'mangaread' }], null);
  assert.deepEqual(one.map((i) => i.id), ['open:0', 'shelf', 'copy']);
  assert.equal(one[1].label, 'Add to');
  const two = mangaMenu([{ source: 'mangaread' }, { source: 'kissmanga' }], 'reading');
  assert.deepEqual(two.map((i) => i.id), ['open', 'shelf', 'copy', 'remove']);
  assert.deepEqual(two[0].sub!.map((i) => [i.id, i.label]), [['open:0', 'MangaRead'], ['open:1', 'KissManga']]);
  assert.equal(two[1].label, 'Move to');
  assert.equal(two[1].sub!.find((i) => i.checked)?.id, 'shelf:reading');
});
