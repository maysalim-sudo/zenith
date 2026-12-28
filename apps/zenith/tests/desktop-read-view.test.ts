import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ChapterRef } from '../src/read/sources/types.ts';
import type { SavedTitle } from '../src/read/store/libraryModel.ts';
import type { Progress, TitleProgress } from '../src/read/store/progressModel.ts';
import { about, chapterDay, chapterLabel, chapterMenu, chapterParts, finishNext, kindOf, learned, mangaLine, mangaMenu, nextChapter, readPart, readShelf } from '../src/desktop/read/view.ts';

const title = (name: string, extra: Partial<SavedTitle> = {}): SavedTitle => ({ source: 'mangaread', url: `https://www.mangaread.org/manga/${name}/`, name, cover: null, genres: [], shelf: 'reading', savedAt: 1000, knownChapters: 0, ...extra });
/** Newest first, as the sites give them. */
const chapters = (n: number): ChapterRef[] => Array.from({ length: n }, (_, i) => ({ url: `c${n - i}`, name: `Chapter ${n - i}`, date: null }));
const entry = (n: number, read: number[] = [], extra: Partial<TitleProgress> = {}): TitleProgress => ({ chapterUrl: `c${n}`, chapterName: `Chapter ${n}`, page: 0, readChapters: read.map((r) => `c${r}`), at: 5000, ...extra });
const names = (l: SavedTitle[]) => l.map((s) => s.name);
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

test('Manhwa includes Manhua and Webtoon; an unknown kind shows only in All', () => {
  const list = [title('a', { type: 'Manga' }), title('b', { type: 'manhwa' }), title('c', { type: 'Manhua' }), title('d', { genres: ['Action', 'Webtoon'] }), title('e', { genres: ['Drama'] })];
  assert.deepEqual(names(readShelf(list, {}, 'reading', { type: 'manhwa', sort: 'title' })), ['b', 'c', 'd']);
  assert.deepEqual(names(readShelf(list, {}, 'reading', { type: 'manga', sort: 'title' })), ['a']);
  assert.deepEqual(names(readShelf(list, {}, 'reading', { type: 'all', sort: 'title' })), ['a', 'b', 'c', 'd', 'e']);
});

test('the kind is also read from genres, in English and Arabic', () => {
  assert.equal(kindOf({ genres: ['Fantasy', 'Manhwa'] }), 'manhwa');
  // Some sites file everything under Manga as well.
  assert.equal(kindOf({ genres: ['Manga', 'Webtoons'] }), 'manhwa');
  assert.equal(kindOf({ genres: ['Manga'] }), 'manga');
  assert.equal(kindOf({ genres: ['أكشن', 'مانهوا'] }), 'manhwa');
  assert.equal(kindOf({ genres: ['مانجا'] }), 'manga');
  assert.equal(kindOf({ genres: ['Action'] }), null);
});

test('only this shelf; never-read titles sort after read ones', () => {
  const list = [title('never', { savedAt: 9000 }), title('old'), title('new'), title('done', { shelf: 'completed' }), title('never2', { savedAt: 9500 })];
  const p: Progress = { [list[1].url]: entry(1, [], { at: 10 }), [list[2].url]: entry(1, [], { at: 20 }), [list[3].url]: entry(1, [], { at: 30 }) };
  assert.deepEqual(names(readShelf(list, p, 'reading', { type: 'all', sort: 'read' })), ['new', 'old', 'never2', 'never']);
  assert.deepEqual(names(readShelf(list, p, 'reading', { type: 'all', sort: 'read', turned: true })), ['old', 'new', 'never2', 'never']);
  assert.deepEqual(names(readShelf(list, p, 'reading', { type: 'all', sort: 'added' })).slice(0, 2), ['never2', 'never']);
});

test('titles sort by name with numbers in order, and words, a genre or a source narrow them', () => {
  const list = [title('Kaiju No. 10'), title('kaiju no. 8', { genres: ['Action'] }), title('Élan', { source: 'ravenscans' })];
  const view = { type: 'all', sort: 'title' } as const;
  assert.deepEqual(names(readShelf(list, {}, 'reading', view)), ['Élan', 'kaiju no. 8', 'Kaiju No. 10']);
  assert.deepEqual(names(readShelf(list, {}, 'reading', { ...view, text: 'elan' })), ['Élan']);
  assert.deepEqual(names(readShelf(list, {}, 'reading', { ...view, genre: 'Action' })), ['kaiju no. 8']);
  assert.deepEqual(names(readShelf(list, {}, 'reading', { ...view, source: 'ravenscans' })), ['Élan']);
});

test('a chapter is called by its number', () => {
  assert.equal(chapterLabel('Chapter 61'), 'Ch. 61');
  assert.equal(chapterLabel('Vol. 3 Chapter 12.5 - The Tower'), 'Ch. 12.5');
  assert.equal(chapterLabel('الفصل 12'), 'Ch. 12');
  assert.equal(chapterLabel('Season 2 Ep. 14'), 'Ch. 14');
  assert.equal(chapterLabel('Prologue'), 'Prologue');
  assert.deepEqual(chapterParts('Chapter 12.5 - The Tower'), { number: '12.5', title: 'The Tower' });
  assert.deepEqual(chapterParts('Chapter 61'), { number: '61', title: null });
  assert.deepEqual(chapterParts('Chapter 68: End'), { number: '68', title: 'End' });
  assert.deepEqual(chapterParts('Prologue'), { number: '', title: 'Prologue' });
});

test('what Read opens: where you stopped, the one after a finished chapter, or the first', () => {
  const all = chapters(68);
  assert.equal(nextChapter(entry(61, upTo(60)), all)?.url, 'c61');
  assert.equal(nextChapter(entry(61, upTo(61)), all)?.url, 'c62');
  assert.equal(nextChapter(entry(68, upTo(68)), all)?.url, 'c68'); // up to date: the last one again
  assert.equal(nextChapter(undefined, all)?.url, 'c1');
  assert.equal(nextChapter(entry(0, [1, 2], { chapterUrl: '', chapterName: '' }), all)?.url, 'c3'); // marked by hand, never opened
  assert.equal(nextChapter(entry(61), undefined)?.name, 'Chapter 61'); // the list isn't there yet
  assert.equal(nextChapter(entry(0, [], { chapterUrl: 'gone', chapterName: 'Chapter 9' }), all)?.url, 'gone');
  assert.equal(nextChapter(undefined, undefined), null);
  assert.equal(nextChapter(undefined, []), null);
});

test('the line under a cover', () => {
  assert.equal(mangaLine(entry(61, upTo(60)), chapters(68), 0), 'Ch. 61 · 8 left');
  // Started in the middle: what's left counts from where you are.
  assert.equal(mangaLine(entry(61), chapters(68), 0), 'Ch. 61 · 8 left');
  assert.equal(mangaLine(entry(68, [68]), chapters(68), 0), 'Up to date');
  assert.equal(mangaLine(undefined, chapters(68), 0), '68 chapters');
  assert.equal(mangaLine(entry(61), undefined, 60), 'Ch. 61');
  assert.equal(mangaLine(undefined, undefined, 60), '60 chapters');
  assert.equal(mangaLine(undefined, undefined, 0), 'Not started');
  assert.equal(mangaLine(undefined, chapters(1), 0), '1 chapter');
});

test('how much is read; nothing to draw before the list is there or before you started', () => {
  assert.equal(readPart(entry(61, upTo(34)), chapters(68)), 0.5);
  assert.equal(readPart(entry(1), chapters(68)), null);
  assert.equal(readPart(undefined, chapters(68)), null);
  assert.equal(readPart(entry(1, [1]), undefined), null);
});

test('a chapter’s day: short when it can be read, else as the site writes it', () => {
  const now = new Date(2026, 11, 26);
  assert.equal(chapterDay('November 1, 2026', now), new Date(2026, 10, 1).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }));
  assert.equal(chapterDay('March 3, 2025', now), new Date(2025, 2, 3).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }));
  assert.equal(chapterDay('March 3, 2025', now, true), '2025');
  // With dots it's always the day first.
  assert.equal(chapterDay('04.10.2026', now), chapterDay('October 4, 2026', now));
  assert.equal(chapterDay('40.10.2026', now), '40.10.2026');
  assert.equal(chapterDay('2 days ago', now), '2 days ago');
  assert.equal(chapterDay('03/04/2026', now), '03/04/2026'); // day or month first: nobody can tell
  assert.equal(chapterDay(null, now), '');
});

test('Mark read finishes the next chapter and moves on, and only touches that title', () => {
  const t = title('x');
  const p: Progress = { [t.url]: entry(61, upTo(60)), other: entry(1) };
  const after = finishNext(p, t, chapters(68), 9000)!;
  assert.equal(after.chapter.url, 'c61');
  assert.equal(after.progress[t.url].chapterUrl, 'c62');
  assert.equal(after.progress[t.url].readChapters.includes('c61'), true);
  assert.equal(after.progress.other, p.other);
  // From nothing: the first one.
  assert.deepEqual(finishNext({}, t, chapters(3), 9000)!.progress[t.url].readChapters, ['c1']);
  // The newest stays where you are; with everything read there's nothing to do.
  assert.equal(finishNext({ [t.url]: entry(3, [1, 2]) }, t, chapters(3), 9000)!.progress[t.url].chapterUrl, 'c3');
  assert.equal(finishNext({ [t.url]: entry(3, [1, 2, 3]) }, t, chapters(3), 9000), null);
  assert.equal(finishNext({}, t, [], 9000), null);
});

test('the menu for one title', () => {
  const m = mangaMenu([title('x')], 'Ch. 61');
  assert.deepEqual(m.map((i) => i.label), ['Read Ch. 61', 'Open', 'Open in a new window', 'Mark Ch. 61 read', 'Move to', 'Mark all read', 'Copy link', 'Remove from library']);
  const move = m.find((i) => i.id === 'move')!.sub!;
  assert.deepEqual(move.map((i) => i.label), ['Reading', 'Plan to read', 'On hold', 'Completed', 'Dropped']);
  assert.equal(move[0].checked, true);
  assert.equal(mangaMenu([title('x')])[0].label, 'Read');
});

test('the menu for several', () => {
  const m = mangaMenu([title('x'), title('y', { shelf: 'onhold' })]);
  assert.deepEqual(m.map((i) => i.label), ['Mark all read', 'Move to', 'Remove 2 from library']);
  assert.equal(m[1].sub!.some((i) => i.checked), false);
});

test('a chapter’s menu', () => {
  assert.deepEqual(chapterMenu('Chapter 61', false).map((i) => i.label), ['Read Ch. 61', 'Mark read', 'Read up to here', 'Mark this and all after it unread']);
  assert.equal(chapterMenu('Chapter 61', true)[1].label, 'Mark unread');
});

test('what a title’s own page says is kept with a title saved without it', () => {
  const bare = title('x');
  const page = { source: bare.source, url: bare.url, name: 'X', cover: 'https://c/x.jpg', genres: ['Action'], type: 'Manhwa', description: '' };
  const now = learned(bare, page);
  assert.deepEqual(now.genres, ['Action', 'Manhwa']);
  assert.equal(now.cover, 'https://c/x.jpg');
  assert.equal(now.savedAt, bare.savedAt);
  assert.equal(learned(now, page), now); // nothing new: the same one, so nothing is saved again
  assert.equal(learned(title('y', { cover: 'c', genres: ['Manga'] }), { ...page, type: undefined }).genres[0], 'Manga');
});

test('what it’s about leaves out the words that aren’t about anything', () => {
  assert.equal(about(['Completed', 'Drama', 'Manga', 'Mature', 'Webtoon']), 'Drama, Mature');
  assert.equal(about(['Manga']), '');
});
