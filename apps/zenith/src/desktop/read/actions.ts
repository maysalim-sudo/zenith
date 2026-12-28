import { router } from 'expo-router';
import { queryClient } from '@zenith/api/data/library';
import { plural } from '@zenith/api/lib/format';
import { chaptersQuery } from '@/read/data';
import { openTitle } from '@/read/features/search/SitePicker';
import type { ChapterRef, SourceId, TitleRef } from '@/read/sources/types';
import { getLibrary, libraryStore, setShelf, SHELVES, type SavedTitle, type Shelf } from '@/read/store/library';
import { getProgress, markChaptersRead, progressStore, readUpTo, readUpToHere, type TitleProgress } from '@/read/store/progress';
import { showSnack } from '@/store/snack';
import { openPath } from '../windows/open';
import { chapterLabel, finishNext, nextChapter } from './view';

// Everything that can be done to manga on a shelf: from the menu, the keys, the bar and the
// details pane. One message for each, however many titles, and its Undo puts all of them back.

const names = (items: { name: string }[]) => (items.length === 1 ? items[0].name : plural(items.length, 'title'));
const failed = (what: string, e?: unknown) => showSnack({ message: `${what}${(e as Error)?.message ? ` ${(e as Error).message}` : ''}`, tone: 'error', ms: 5000 });

/** The list that's here already, or else from the site (passing its check if it asks). */
const chaptersOf = (i: TitleRef): Promise<ChapterRef[]> => queryClient.ensureQueryData(chaptersQuery(i.source, i.url));

export const openChapter = (source: SourceId, title: string, chapter: string) => router.push({ pathname: '/manga/chapter/[source]/[chapter]', params: { source, chapter, title } });

async function read(i: TitleRef) {
  const entry = getProgress()[i.url];
  try {
    // A chapter you're in the middle of opens without the list.
    const middle = entry?.chapterUrl && !entry.readChapters.includes(entry.chapterUrl);
    const c = nextChapter(entry, middle ? undefined : await chaptersOf(i));
    if (c) openChapter(i.source, i.url, c.url);
    else failed(`${i.name} has no chapters yet.`);
  } catch (e) {
    failed(`Couldn’t open ${i.name}.`, e);
  }
}

/** Remembers how these stood, to put them back. */
export function keepProgress(urls: string[]): () => void {
  const before = getProgress();
  const was = urls.map((u): [string, TitleProgress | undefined] => [u, before[u]]);
  return () => {
    const now = { ...getProgress() };
    for (const [u, entry] of was) {
      if (entry) now[u] = entry;
      else delete now[u];
    }
    progressStore.set(now);
  };
}

async function readNext(i: TitleRef) {
  try {
    const done = finishNext(getProgress(), i, await chaptersOf(i), Date.now());
    if (!done) return showSnack({ message: `${i.name} is up to date` });
    const undo = keepProgress([i.url]);
    progressStore.set(done.progress);
    showSnack({ message: `${chapterLabel(done.chapter.name)} read · ${i.name}`, undo });
  } catch (e) {
    failed('That didn’t save.', e);
  }
}

async function readAll(items: TitleRef[]) {
  const lists = await Promise.allSettled(items.map(chaptersOf));
  const undo = keepProgress(items.map((i) => i.url));
  const done: TitleRef[] = [];
  let all = getProgress();
  lists.forEach((l, n) => {
    if (l.status !== 'fulfilled' || !l.value.length) return;
    all = readUpTo(all, items[n].url, l.value, l.value[0].url, Date.now(), items[n]);
    done.push(items[n]);
  });
  if (!done.length) return failed(`Couldn’t load the chapters of ${names(items)}.`);
  progressStore.set(all);
  const missed = items.length - done.length;
  showSnack({ message: `Marked all of ${names(done)} read${missed ? `. ${plural(missed, 'title')} couldn’t be loaded.` : ''}`, undo });
}

function moveTo(items: SavedTitle[], shelf: Shelf) {
  const able = items.filter((i) => i.shelf !== shelf);
  if (!able.length) return;
  libraryStore.set(able.reduce((l, i) => setShelf(l, i.url, shelf), getLibrary()));
  showSnack({
    message: `Moved ${names(able)} to ${SHELVES.find((s) => s.id === shelf)!.label}`,
    undo: () => libraryStore.set(able.reduce((l, i) => setShelf(l, i.url, i.shelf), getLibrary())),
  });
}

/** What you read stays, for when it's added again. */
function remove(items: SavedTitle[]) {
  if (!items.length) return;
  const gone = new Set(items.map((i) => i.url));
  libraryStore.set(getLibrary().filter((s) => !gone.has(s.url)));
  showSnack({ message: `Removed ${names(items)}`, undo: () => libraryStore.set([...items, ...getLibrary().filter((s) => !gone.has(s.url))]) });
}

async function copyLink(items: TitleRef[]) {
  try {
    await navigator.clipboard.writeText(items.map((i) => i.url).join('\n'));
    showSnack({ message: items.length === 1 ? 'Link copied' : `${items.length} links copied` });
  } catch {
    failed('Couldn’t copy the link');
  }
}

const toWindow = (i: TitleRef) => openPath(`/manga/title/${i.source}/${encodeURIComponent(i.url)}`);

export const mangaActions = { read, readNext, readAll, moveTo, remove, copyLink, open: openTitle, window: toWindow };

/** What a line of `mangaMenu` does. */
export function pickManga(id: string, items: SavedTitle[]) {
  const [what, value] = id.split(':');
  switch (what) {
    case 'read':
      return void read(items[0]);
    case 'open':
      return openTitle(items[0]);
    case 'window':
      return toWindow(items[0]);
    case 'readNext':
      return void readNext(items[0]);
    case 'readAll':
      return void readAll(items);
    case 'move':
      return moveTo(items, value as Shelf);
    case 'copy':
      return void copyLink(items);
    case 'remove':
      return remove(items);
  }
}

/** Marks chapters by hand, with an Undo when it's more than one tick. */
export function markPicked(title: TitleRef, chapters: ChapterRef[], on: boolean) {
  const undo = keepProgress([title.url]);
  markChaptersRead(title.url, chapters.map((c) => c.url), on);
  if (chapters.length > 1) showSnack({ message: `Marked ${plural(chapters.length, 'chapter')} ${on ? 'read' : 'unread'}`, undo });
}

/** What a line of `chapterMenu` does. `all`: every chapter, newest first. */
export function pickChapter(id: string, title: TitleRef, all: ChapterRef[], c: ChapterRef) {
  if (id === 'read') return openChapter(title.source, title.url, c.url);
  if (id === 'mark' || id === 'unmark') return markPicked(title, [c], id === 'mark');
  if (id === 'after') return markPicked(title, all.slice(0, all.findIndex((x) => x.url === c.url) + 1), false);
  if (id !== 'upTo') return;
  const undo = keepProgress([title.url]);
  readUpToHere(title.url, all, c.url, title);
  showSnack({ message: `Read up to ${chapterLabel(c.name)}`, undo });
}
