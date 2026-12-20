import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseGenres, parseSearch } from '../src/read/sources/madara.ts';
import { DEFAULT_QUERY, filterGenreNames, matchesGenres, searchUrl, type Query } from '../src/read/sources/filters.ts';
import { siteOf } from '../src/read/sources/sites.ts';
import { search, searchAll } from '../src/read/sources/index.ts';

const page = (id: string) => readFileSync(new URL(`./fixtures/${id}-browse.html`, import.meta.url), 'utf8');
const q = (patch: Partial<Query>): Query => ({ ...DEFAULT_QUERY, ...patch });

test('each site lists its genres with the names people read', () => {
  const kiss = parseGenres(page('kissmanga'));
  assert.ok(kiss.length > 40, String(kiss.length));
  assert.deepEqual(kiss.find((g) => g.slug === '4-koma'), { slug: '4-koma', name: '4 koma' });
  const gg = parseGenres(page('mangagg'));
  assert.deepEqual(gg.filter((g) => g.name === 'Action').map((g) => g.slug).sort(), ['action', 'action-genre-new']);
  assert.equal(new Set(gg.map((g) => g.slug)).size, gg.length, 'each slug once');
  for (const s of ['manhwatop', 'mangaread']) assert.ok(parseGenres(page(s)).length > 20, s);
});

test('browsing without typing finds titles on every Madara site', () => {
  for (const [s, base] of [['kissmanga', 'https://kissmanga.in'], ['mangagg', 'https://mangagg.com'], ['manhwatop', 'https://manhwatop.com']] as const)
    assert.ok(parseSearch(page(s), base, s).length > 5, s);
});

test('the search address carries the words, genres, status, sort and page', () => {
  const genres = [{ slug: 'action', name: 'Action' }, { slug: 'manhwa', name: 'Manhwa' }];
  const url = new URL(searchUrl(siteOf('kissmanga'), q({ text: 'solo leveling', genres: ['Action'], types: ['Manhwa'], status: 'completed', sort: 'latest' }), genres, 1)!);
  assert.equal(url.origin + url.pathname, 'https://kissmanga.in/');
  assert.equal(url.searchParams.get('s'), 'solo leveling');
  assert.equal(url.searchParams.get('post_type'), 'wp-manga');
  assert.deepEqual(url.searchParams.getAll('genre[]').sort(), ['action', 'manhwa']);
  assert.equal(url.searchParams.get('op'), '1', 'every genre must match');
  assert.deepEqual(url.searchParams.getAll('status[]'), ['end']);
  assert.equal(url.searchParams.get('m_orderby'), 'latest');
  assert.equal(new URL(searchUrl(siteOf('kissmanga'), q({}), [], 3)!).pathname, '/page/3/');
});

test('a genre a site files under two names is asked for both, and matched by name', () => {
  const genres = [{ slug: 'action', name: 'Action' }, { slug: 'action-genre-new', name: 'Action' }];
  const url = new URL(searchUrl(siteOf('mangagg'), q({ genres: ['Action'] }), genres, 1)!);
  assert.deepEqual(url.searchParams.getAll('genre[]').sort(), ['action', 'action-genre-new']);
  assert.equal(url.searchParams.get('op'), '', 'either name will do');
});

test("a site without the genre isn't asked", () => {
  assert.equal(searchUrl(siteOf('kissmanga'), q({ types: ['Manhua'] }), [{ slug: 'action', name: 'Action' }], 1), null);
});

test("MangaRead's trending list is broken, so it sorts by views", () => {
  assert.equal(new URL(searchUrl(siteOf('mangaread'), q({ sort: 'trending' }), [], 1)!).searchParams.get('m_orderby'), 'views');
});

test('results must have every chosen genre, when the site shows genres', () => {
  const r = (genres: string[]) => ({ source: 'mangagg' as const, url: 'u', name: 'n', cover: null, genres });
  assert.ok(matchesGenres(r(['Action', 'Manhwa', 'Drama']), ['action', 'manhwa']));
  assert.ok(!matchesGenres(r(['Action', 'Drama']), ['Action', 'Manhwa']));
  assert.ok(matchesGenres(r([]), ['Action']), 'no genres shown: trust the site');
});

test('the genre list hides adult genres while the switch is off, and blocked ones always', () => {
  const names = ['Action', 'Ecchi', 'Smut', 'Lolicon', 'Romance', 'Manhwa', 'action', 'Manga', '19+'];
  assert.deepEqual(filterGenreNames([names, names], false), ['Action', 'Romance']);
  assert.deepEqual(filterGenreNames([names, names], true), ['19+', 'Action', 'Ecchi', 'Romance', 'Smut']);
});

test("the genre list keeps genres two sites agree on, in their usual spelling", () => {
  const a = ['Action', 'Acton', 'ADAPTATION', 'Adenture', 'Isekai'];
  const b = ['action', 'Adaptation', 'Adventure', 'Isekai'];
  assert.deepEqual(filterGenreNames([a, b], true), ['Action', 'Adaptation', 'Isekai']);
  assert.deepEqual(filterGenreNames([a], true), ['Action', 'ADAPTATION', 'Acton', 'Adenture', 'Isekai'].sort((x, y) => x.localeCompare(y)), 'one site: all of them');
});

test('search reads a page of results and keeps only ones with every genre', async () => {
  const html = page('mangagg');
  const fetcher = async (_s: string, url: string) => (url.includes('ajax') ? '' : url.includes('post_type=wp-manga&m_orderby') && !url.includes('genre') ? html : html);
  const all = await search('mangagg', q({}), 1, undefined, fetcher, async () => []);
  assert.ok(all.length > 5);
  const smut = await search('mangagg', q({ genres: ['Smut'] }), 1, undefined, fetcher, async () => [{ slug: 'smut', name: 'Smut' }]);
  assert.ok(smut.length > 0 && smut.every((r) => r.genres.includes('Smut')));
});

test('searching all sites asks only the chosen ones', async () => {
  const asked: string[] = [];
  const fetcher = async (s: string) => (asked.push(s), []);
  for await (const _ of searchAll(q({ sites: ['mangagg', 'kissmanga'] }), true, fetcher)) void _;
  assert.deepEqual(asked.sort(), ['kissmanga', 'mangagg']);
});
