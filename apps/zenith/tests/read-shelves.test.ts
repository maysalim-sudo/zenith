import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addSaved, onShelf, readLibrary, setShelf, SHELVES, stillReading } from '../src/read/store/libraryModel.ts';
import { continueReading, markChapters, setPage } from '../src/read/store/progressModel.ts';
import { chapterNumber, findChapters, orderChapters } from '../src/read/features/reader/chapterNav.ts';
import { mergeReadingSettings } from '../src/read/store/settingsModel.ts';

const t = { source: 'mangaread' as const, url: 'https://www.mangaread.org/manga/x/', name: 'X', cover: null, genres: [] };
const y = { ...t, url: 'https://www.mangaread.org/manga/y/', name: 'Y' };
const ch = (n: number | string) => ({ url: `c${n}`, name: `Chapter ${n}`, date: null });

test('the shelves, in order', () => {
  assert.deepEqual(SHELVES.map((s) => s.id), ['reading', 'planned', 'onhold', 'completed', 'dropped']);
  assert.deepEqual(SHELVES.map((s) => s.label), ['Reading', 'Plan to read', 'On hold', 'Completed', 'Dropped']);
});

test('saving puts a title on Reading unless a shelf is named', () => {
  assert.equal(addSaved([], t, 3, 1)[0].shelf, 'reading');
  assert.equal(addSaved([], t, 3, 1, 'planned')[0].shelf, 'planned');
});

test('titles saved before shelves existed land on Reading', () => {
  const old = [{ ...t, savedAt: 1, knownChapters: 3 }];
  assert.equal(readLibrary(JSON.stringify(old))[0].shelf, 'reading');
  assert.equal(readLibrary(JSON.stringify([{ ...old[0], shelf: 'nope' }]))[0].shelf, 'reading');
});

test('a title moves between shelves and keeps the rest', () => {
  const list = setShelf(addSaved([], t, 3, 1), t.url, 'dropped');
  assert.equal(list[0].shelf, 'dropped');
  assert.equal(list[0].knownChapters, 3);
  assert.deepEqual(onShelf(list, 'dropped').map((s) => s.url), [t.url]);
  assert.deepEqual(onShelf(list, 'reading'), []);
  assert.equal(readLibrary(JSON.stringify(list))[0].shelf, 'dropped', 'the shelf survives a reload');
});

test('dropped and completed titles leave Continue reading', () => {
  let p = setPage({}, t.url, ch(1), 0, 1, t);
  p = setPage(p, y.url, ch(1), 0, 2, y);
  const lib = setShelf(addSaved(addSaved([], t, 1, 1), y, 1, 1), t.url, 'dropped');
  assert.deepEqual(stillReading(continueReading(p), lib).map((e) => e.title.name), ['Y']);
  assert.deepEqual(stillReading(continueReading(p), setShelf(lib, y.url, 'completed')).map((e) => e.title.name), []);
  assert.deepEqual(stillReading(continueReading(p), setShelf(lib, t.url, 'onhold')).map((e) => e.title.name), ['Y', 'X']);
});

test('chapters can be marked read and unread, even before reading starts', () => {
  let p = markChapters({}, t.url, ['c1', 'c2'], true, 5);
  assert.deepEqual(continueReading({ ...p, [t.url]: { ...p[t.url], title: t } }), [], 'marking alone is not reading');
  assert.deepEqual(p[t.url].readChapters, ['c1', 'c2']);
  p = markChapters(p, t.url, ['c1'], false, 6);
  assert.deepEqual(p[t.url].readChapters, ['c2']);
  p = markChapters(p, t.url, ['c2', 'c3'], true, 7);
  assert.deepEqual(p[t.url].readChapters, ['c2', 'c3'], 'no repeats');
});

test('chapter numbers come out of their names', () => {
  assert.equal(chapterNumber('Chapter 12'), 12);
  assert.equal(chapterNumber('Ch. 10.5 - The end'), 10.5);
  assert.equal(chapterNumber('Prologue'), null);
});

test('finding chapter 1 puts chapter 1 first', () => {
  const list = [ch(120), ch(12), ch(11), ch(10), ch(2), ch(1), { url: 'p', name: 'Prologue', date: null }];
  assert.deepEqual(findChapters(list, '1').map((c) => c.name), ['Chapter 1', 'Chapter 120', 'Chapter 12', 'Chapter 11', 'Chapter 10']);
  assert.deepEqual(findChapters(list, 'prol').map((c) => c.name), ['Prologue']);
  assert.equal(findChapters(list, '  ').length, list.length);
});

test('chapters read newest or oldest first', () => {
  const list = [ch(3), ch(2), ch(1)];
  assert.deepEqual(orderChapters(list, 'oldest').map((c) => c.url), ['c1', 'c2', 'c3']);
  assert.equal(orderChapters(list, 'newest'), list);
  assert.equal(mergeReadingSettings({}).chapterOrder, 'newest');
  assert.equal(mergeReadingSettings({ chapterOrder: 'oldest' }).chapterOrder, 'oldest');
});

test("I've read up to here: that chapter and all before it are read, and your place is the next one", async () => {
  const { readUpTo } = await import('../src/read/store/progressModel.ts');
  const list = [ch(4), ch(3), ch(2), ch(1)]; // newest first, as the sites list them
  const p = readUpTo({}, t.url, list, 'c2', 9, t);
  assert.deepEqual([...p[t.url].readChapters].sort(), ['c1', 'c2']);
  assert.equal(p[t.url].chapterUrl, 'c3');
  assert.equal(p[t.url].chapterName, 'Chapter 3');
  assert.equal(p[t.url].page, 0);
  assert.deepEqual(continueReading(p).map((e) => e.chapterName), ['Chapter 3'], 'it shows in Continue reading');
  const last = readUpTo({}, t.url, list, 'c4', 9, t);
  assert.equal(last[t.url].chapterUrl, 'c4', 'caught up: your place stays on the newest');
});

test('how far you are: chapters read out of all', async () => {
  const { readCount } = await import('../src/read/store/progressModel.ts');
  const p = markChapters({}, t.url, ['c1', 'c2', 'gone'], true, 1);
  assert.equal(readCount(p[t.url], [ch(3), ch(2), ch(1)]), 2, 'chapters no longer listed are not counted');
  assert.equal(readCount(undefined, [ch(1)]), 0);
});
