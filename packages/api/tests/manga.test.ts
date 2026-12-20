import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importBatches, MAX_BATCH, MAX_BATCH_BYTES, toImport, type LocalProgress, type MangaTitle } from '../src/lib/manga.ts';

const ref = (url: string) => ({ source: 'mangadex', url, name: `Title ${url}`, cover: null, genres: ['Action'] });
const saved = (url: string): MangaTitle => ({ ...ref(url), shelf: 'reading', savedAt: 1, knownChapters: 3 });
const local = (url: string, readChapters: string[] = [`${url}/ch-1`]): LocalProgress[string] => ({
  chapterUrl: `${url}/ch-2`,
  chapterName: 'Chapter 2',
  page: 1,
  readChapters,
  at: 10,
  title: ref(url),
});

test('toImport turns Reader\'s progress record into entries keyed by titleUrl', () => {
  const a = 'https://x.test/a';
  const b = 'https://x.test/b';
  const out = toImport([saved(a)], { [a]: local(a), [b]: { ...local(b), title: undefined } });
  assert.deepEqual(out.titles, [saved(a)]);
  assert.deepEqual(out.progress, [
    { titleUrl: a, ...local(a) },
    { titleUrl: b, chapterUrl: `${b}/ch-2`, chapterName: 'Chapter 2', page: 1, readChapters: [`${b}/ch-1`], at: 10 },
  ]);
});

test('importBatches keeps every item and at most MAX_BATCH of each kind per batch', () => {
  const titles = Array.from({ length: 250 }, (_, i) => saved(`https://x.test/${i}`));
  const progress = Object.fromEntries(Array.from({ length: 130 }, (_, i) => [`https://x.test/${i}`, local(`https://x.test/${i}`)]));
  const batches = importBatches(toImport(titles, progress));
  assert.equal(batches.flatMap((b) => b.titles).length, 250);
  assert.equal(batches.flatMap((b) => b.progress).length, 130);
  for (const b of batches) {
    assert.ok(b.titles.length <= MAX_BATCH);
    assert.ok(b.progress.length <= MAX_BATCH);
  }
});

test('importBatches stays under the size limit even with huge read lists', () => {
  const many = (url: string) => Array.from({ length: 3000 }, (_, i) => `${url}/chapter-number-${i}-with-a-long-slug`);
  const progress = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`https://x.test/${i}`, local(`https://x.test/${i}`, many(`https://x.test/${i}`))]));
  const batches = importBatches(toImport([], progress));
  assert.equal(batches.flatMap((b) => b.progress).length, 20);
  assert.ok(batches.length > 1);
  for (const b of batches) assert.ok(JSON.stringify(b).length < MAX_BATCH_BYTES, `batch of ${JSON.stringify(b).length} bytes`);
});

test('nothing to upload gives no batches', () => {
  assert.deepEqual(importBatches(toImport([], {})), []);
});
