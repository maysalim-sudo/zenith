import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_READING_SETTINGS, mergeReadingSettings } from '../src/read/store/settingsModel.ts';
import { addSaved, newChapters, readLibrary, removeSaved, type SavedTitle } from '../src/read/store/libraryModel.ts';
import { markRead, readProgress, setPage } from '../src/read/store/progressModel.ts';

const t = { source: 'mangaread' as const, url: 'https://www.mangaread.org/manga/x/', name: 'X', cover: null, genres: [] };

test('settings default to adult off and strip', () => {
  assert.equal(DEFAULT_READING_SETTINGS.adultTitles, false);
  assert.equal(DEFAULT_READING_SETTINGS.mangaMode, 'strip');
  assert.equal(DEFAULT_READING_SETTINGS.pagesDirection, 'rtl');
  assert.equal(mergeReadingSettings({ adultTitles: 'yes', mangaMode: 'x' }).adultTitles, false);
  assert.equal(mergeReadingSettings({ adultTitles: true, mangaMode: 'pages', pagesDirection: 'ltr' }).mangaMode, 'pages');
});

test('a saved title survives a reload, bad entries are dropped', () => {
  const saved = addSaved([], t, 12, 1000);
  assert.equal(saved.length, 1);
  assert.equal(addSaved(saved, t, 12, 2000).length, 1, 'saving twice keeps one');
  const back = readLibrary(JSON.stringify([...saved, { url: 42 }, { ...t, source: 'nope' }]));
  assert.deepEqual(back, saved);
  assert.deepEqual(readLibrary('not json'), []);
  assert.deepEqual(removeSaved(saved, t.url), []);
});

test('progress keeps the page you are on and marks read', () => {
  let p = setPage({}, t.url, { url: 'c1', name: 'Chapter 1' }, 4, 1000);
  assert.equal(p[t.url].page, 4);
  p = setPage(p, t.url, { url: 'c1', name: 'Chapter 1' }, 2, 2000);
  assert.equal(p[t.url].page, 2, 'going back a page is remembered too');
  p = markRead(p, t.url, 'c1');
  p = markRead(p, t.url, 'c1');
  assert.deepEqual(p[t.url].readChapters, ['c1']);
  assert.deepEqual(readProgress(JSON.stringify(p)), p);
  assert.deepEqual(readProgress('[]'), {});
});

test('newChapters counts only the extra ones', () => {
  const s: SavedTitle = { ...t, savedAt: 1, knownChapters: 10 };
  assert.equal(newChapters(s, 13), 3);
  assert.equal(newChapters(s, 10), 0);
  assert.equal(newChapters(s, 8), 0);
});

test('progress remembers the title it belongs to, for Continue reading', async () => {
  const { continueReading } = await import('../src/read/store/progressModel.ts');
  let p = setPage({}, t.url, { url: 'c1', name: 'Chapter 1' }, 0, 1000, t);
  p = setPage(p, 'https://www.mangaread.org/manga/y/', { url: 'c9', name: 'Chapter 9' }, 3, 2000, { ...t, url: 'https://www.mangaread.org/manga/y/', name: 'Y' });
  const list = continueReading(p);
  assert.deepEqual(list.map((e) => e.title.name), ['Y', 'X'], 'latest first');
  assert.equal(list[0].chapterName, 'Chapter 9');
  assert.deepEqual(readProgress(JSON.stringify(p)), p, 'the title survives a reload');
  const noTitle = setPage({}, t.url, { url: 'c1', name: 'Chapter 1' }, 0, 1000);
  assert.deepEqual(continueReading(noTitle), [], 'entries without a title are left out');
});
