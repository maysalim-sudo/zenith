import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseChapterImages, parseChapters, parseSearch, parseTitle } from '../src/read/sources/madara.ts';
import type { SourceId } from '../src/read/sources/types.ts';

const SITES: { id: SourceId; base: string }[] = [
  { id: 'mangaread', base: 'https://www.mangaread.org' },
  { id: 'kissmanga', base: 'https://kissmanga.in' },
  { id: 'manhwatop', base: 'https://manhwatop.com' },
  { id: 'mangagg', base: 'https://mangagg.com' },
];
const page = (id: string, kind: string) => readFileSync(new URL(`./fixtures/${id}-${kind}.html`, import.meta.url), 'utf8');

test('search finds titles on every Madara site', () => {
  for (const s of SITES) {
    const results = parseSearch(page(s.id, 'search'), s.base, s.id);
    assert.ok(results.length > 0, `${s.id}: no results`);
    assert.ok(results[0].name.length > 0, `${s.id}: no name`);
    assert.ok(results[0].url.startsWith(s.base + '/'), `${s.id}: ${results[0].url}`);
    assert.equal(results[0].source, s.id);
  }
});

test('names come out as text, not HTML codes', () => {
  const [first] = parseSearch(page('mangagg', 'search'), 'https://mangagg.com', 'mangagg');
  assert.equal(first.name, 'Omniscient Reader’s Viewpoint');
});

test('title has genres and a description', () => {
  const t = parseTitle(page('mangaread', 'title'), 'https://www.mangaread.org/manga/solo-leveling-ragnarok/', 'mangaread');
  assert.ok(t.genres.includes('Action'), t.genres.join(','));
  assert.ok(t.genres.includes('Manhwa'));
  assert.ok(t.description.startsWith('A brief description'), t.description.slice(0, 40));
  assert.equal(t.name, 'Solo Leveling: Ragnarok');
});

test('chapters come newest first', () => {
  const chapters = parseChapters(page('mangaread', 'chapters'), 'https://www.mangaread.org');
  assert.equal(chapters.length, 79);
  assert.ok(chapters[0].url.endsWith('/chapter-77/'), chapters[0].url);
  assert.ok(chapters[0].name.length > 0);
});

test('prefers data-src over a placeholder src', () => {
  const images = parseChapterImages(page('manhwatop', 'chapter'), 'https://manhwatop.com');
  assert.ok(images.length > 0);
  for (const u of images) assert.ok(!u.endsWith('.svg'), u);
});

test('every site gives the pages of a chapter', () => {
  for (const s of SITES) assert.ok(parseChapterImages(page(s.id, 'chapter'), s.base).length > 0, s.id);
});

test('addresses are absolute and trimmed', () => {
  const ok = /^https:\/\/\S+$/;
  for (const s of SITES) {
    for (const r of parseSearch(page(s.id, 'search'), s.base, s.id)) {
      assert.match(r.url, ok);
      if (r.cover) assert.match(r.cover, ok);
    }
    for (const c of parseChapters(page(s.id, 'chapters'), s.base)) assert.match(c.url, ok);
    for (const u of parseChapterImages(page(s.id, 'chapter'), s.base)) assert.match(u, ok);
  }
});
