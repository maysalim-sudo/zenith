import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseChapterImages, parseChapters, parseSearch, parseTitle } from '../src/read/sources/madara.ts';
import { siteOf } from '../src/read/sources/sites.ts';

// Pages saved from Salim's phone (2026-12-18), where these sites pass Cloudflare by themselves.
const page = (name: string) => readFileSync(new URL(`./fixtures/${name}.html`, import.meta.url), 'utf8');
const TG = 'https://www.toongod.org';

test('ToonGod is an English adult site', () => {
  assert.equal(siteOf('toongod').lang, 'en');
  assert.equal(siteOf('toongod').adult, true);
  assert.equal(siteOf('detectiveconan').lang, 'ar');
});

test('ToonGod browse, title and chapters', () => {
  const r = parseSearch(page('toongod-browse'), TG, 'toongod');
  assert.ok(r.length >= 15, String(r.length));
  assert.ok(r[0].url.startsWith(TG + '/webtoon/'));
  const t = parseTitle(page('toongod-title'), r[0].url, 'toongod');
  assert.ok(t.genres.includes('Action'));
  const c = parseChapters(page('toongod-title'), TG);
  assert.equal(c.length, 4);
  assert.match(c[0].url, /chapter-4\/$/);
});

test('ToonGod chapter pages', () => {
  const p = parseChapterImages(page('toongod-chapter'), TG);
  assert.equal(p.length, 36);
  assert.ok(p[0].startsWith('https://i.tngcdn.com/'));
});

test("a page-by-page chapter gives all its pictures from the site's list, not just the first", () => {
  const p = parseChapterImages(page('detectiveconan-chapter'), 'https://manga.detectiveconanar.com');
  assert.ok(p.length > 1, String(p.length));
  assert.match(p[0], /\/1\.png$/);
  assert.match(p[1], /\/2\.png$/);
});
