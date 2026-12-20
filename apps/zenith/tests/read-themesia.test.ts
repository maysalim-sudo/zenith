import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseThemesiaChapters, parseThemesiaGenres, parseThemesiaImages, parseThemesiaSearch, parseThemesiaTitle, themesiaSearchUrl } from '../src/read/sources/themesia.ts';
import { DEFAULT_QUERY, type Query } from '../src/read/sources/filters.ts';
import { siteOf } from '../src/read/sources/sites.ts';

const page = (kind: string) => readFileSync(new URL(`./fixtures/ravenscans-${kind}.html`, import.meta.url), 'utf8');
const BASE = 'https://ravenscans.org';
const q = (patch: Partial<Query>): Query => ({ ...DEFAULT_QUERY, ...patch });

test('Ravenscans search: titles with covers and their type, not the sidebar', () => {
  const r = parseThemesiaSearch(page('search'), BASE, 'ravenscans');
  assert.equal(r.length, 20);
  assert.equal(r[0].name, 'Solo Swordmaster');
  assert.equal(r[0].url, 'https://ravenscans.org/manga/solo-swordmaster/');
  assert.ok(r[0].cover?.startsWith('https://'), String(r[0].cover));
  assert.deepEqual(r[0].genres, [], 'genres come from the title page');
  assert.equal(r[0].type, 'Manhwa');
});

test('Ravenscans browse page reads the same way', () => {
  assert.equal(parseThemesiaSearch(page('browse'), BASE, 'ravenscans').length, 30);
});

test('Ravenscans title page: name, cover, genres, description', () => {
  const t = parseThemesiaTitle(page('title'), 'https://ravenscans.org/manga/solo-swordmaster/', 'ravenscans');
  assert.equal(t.name, 'Solo Swordmaster');
  assert.ok(t.cover?.startsWith('https://'));
  assert.ok(t.genres.length > 0);
  assert.match(t.description, /dragons and magic/);
});

test('Ravenscans chapters, newest first', () => {
  const c = parseThemesiaChapters(page('title'), BASE);
  assert.equal(c.length, 31);
  assert.deepEqual(c[0], { url: 'https://ravenscans.org/solo-swordmaster-chapter-31/', name: 'Chapter 31', date: 'December 15, 2026' });
});

test("Ravenscans chapter pages come from the reader's own list", () => {
  const imgs = parseThemesiaImages(page('chapter'), BASE);
  assert.ok(imgs.length > 5);
  assert.equal(imgs[0], 'https://cdn5.ravenscans.org/solo-swordmaster/chapter-1/0.jpg');
  assert.equal(new Set(imgs).size, imgs.length);
});

test('Ravenscans genres have ids', () => {
  const g = parseThemesiaGenres(page('browse'));
  assert.ok(g.length > 20);
  assert.deepEqual(g.find((x) => x.name === 'Action'), { slug: '4', name: 'Action' });
});

test('Ravenscans search address: words, genres, one type, status, sort, page', () => {
  const genres = [{ slug: '4', name: 'Action' }];
  const u = new URL(themesiaSearchUrl(siteOf('ravenscans'), q({ text: 'solo', genres: ['Action'], types: ['Manhwa'], status: 'ongoing', sort: 'latest' }), genres, 2)!);
  assert.equal(u.pathname, '/manga/');
  assert.equal(u.searchParams.get('title'), 'solo');
  assert.deepEqual(u.searchParams.getAll('genre[]'), ['4']);
  assert.equal(u.searchParams.get('type'), 'manhwa');
  assert.equal(u.searchParams.get('status'), 'ongoing');
  assert.equal(u.searchParams.get('order'), 'update');
  assert.equal(u.searchParams.get('page'), '2');
  const browse = new URL(themesiaSearchUrl(siteOf('ravenscans'), q({}), [], 1)!);
  assert.equal(browse.searchParams.get('order'), 'popular', 'browsing shows what is popular');
  assert.equal(new URL(themesiaSearchUrl(siteOf('ravenscans'), q({ types: ['Manga', 'Manhwa'] }), [], 1)!).searchParams.get('type'), null, 'two types: filtered by the app');
  assert.equal(themesiaSearchUrl(siteOf('ravenscans'), q({ genres: ['Isekai'] }), genres, 1), null);
});
