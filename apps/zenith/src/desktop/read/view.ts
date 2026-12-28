import { plural } from '@zenith/api/lib/format';
import { chapterNumber } from '../../read/features/reader/chapterNav.ts';
import type { ChapterRef, SourceId, TitleDetails, TitleRef } from '../../read/sources/types.ts';
import { SHELVES, type SavedTitle, type Shelf } from '../../read/store/libraryModel.ts';
import { markChapters, readCount, setPage, type Progress, type TitleProgress } from '../../read/store/progressModel.ts';
import type { MenuItem } from '../menu/items.ts';

// The manga shelves: what is on one, in which order, and what is written about it. Pure, so tests run it.

export type MangaKind = 'all' | 'manga' | 'manhwa';
export type MangaSort = 'read' | 'added' | 'title';

export interface MangaView {
  type: MangaKind;
  sort: MangaSort;
  /** The order the other way round. */
  turned?: boolean;
  genre?: string | null;
  source?: SourceId | null;
  /** Words to find in the names. */
  text?: string;
}

export const MANGA_SORTS: { key: MangaSort; label: string }[] = [
  { key: 'read', label: 'Last read' },
  { key: 'added', label: 'Date added' },
  { key: 'title', label: 'Title' },
];

const MANHWA = /manhwa|manhua|webtoon|مانهوا|مانها|ويب ?تون/i;
const MANGA = /^(manga|مانجا|مانغا)$/i;

/** Korean and Chinese comics read as one long strip, so they count together. Null: the site doesn't say. */
export function kindOf(t: Pick<TitleRef, 'genres' | 'type'>): 'manga' | 'manhwa' | null {
  const said = [t.type ?? '', ...t.genres].map((g) => g.trim());
  return said.some((g) => MANHWA.test(g)) ? 'manhwa' : said.some((g) => MANGA.test(g)) ? 'manga' : null;
}

/** The first two genres that say what it's about: not its kind, nor that it's finished. */
export const about = (genres: string[]) =>
  genres
    .filter((g) => !MANGA.test(g.trim()) && !MANHWA.test(g) && !/^(completed|ongoing)$/i.test(g.trim()))
    .slice(0, 2)
    .join(', ');

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function readShelf(list: SavedTitle[], progress: Progress, shelf: Shelf, view: MangaView): SavedTitle[] {
  const words = fold(view.text ?? '');
  const turn = view.turned ? -1 : 1;
  const byName = (a: SavedTitle, b: SavedTitle) => collator.compare(a.name, b.name);
  return list
    .filter(
      (s) =>
        s.shelf === shelf &&
        (view.type === 'all' || kindOf(s) === view.type) &&
        (!view.genre || s.genres.includes(view.genre)) &&
        (!view.source || s.source === view.source) &&
        (!words || fold(s.name).includes(words))
    )
    .sort((a, b) => {
      if (view.sort === 'title') return byName(a, b) * turn;
      if (view.sort === 'added') return (b.savedAt - a.savedAt) * turn || byName(a, b);
      const [x, y] = [progress[a.url]?.at, progress[b.url]?.at];
      // Never read: last whichever way round, the newest added first.
      if (!x || !y) return Number(!x) - Number(!y) || b.savedAt - a.savedAt || byName(a, b);
      return (y - x) * turn || byName(a, b);
    });
}

export const genresOf = (list: SavedTitle[]) => [...new Set(list.flatMap((s) => s.genres))].sort(collator.compare);
export const sourcesOf = (list: SavedTitle[]) => [...new Set(list.map((s) => s.source))];

// ---- Chapters

/** "Vol. 3 Chapter 12.5 - The Tower": the number after the last word for a chapter, else the first one. */
const NUMBERED = /(?:chapter|chap|ch|episode|ep|الفصل|فصل)[\s.:#-]*(\d+(?:\.\d+)?)/i;
const numberIn = (name: string): string | null => NUMBERED.exec(name)?.[1] ?? chapterNumber(name)?.toString() ?? null;

export function chapterLabel(name: string): string {
  const n = numberIn(name);
  return n === null ? name : `Ch. ${n}`;
}

/** A chapter's number and, when it has one, its own name. */
export function chapterParts(name: string): { number: string; title: string | null } {
  const n = numberIn(name);
  if (n === null) return { number: '', title: name };
  const rest = name.slice(name.indexOf(n) + n.length).replace(/^[\s:.–—-]+/, '').trim();
  return { number: n, title: rest || null };
}

const DATED = /^\p{L}+ \d{1,2},? \d{4}$/u;
/** "20.12.2026": with dots the day is always first. */
const DOTTED = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/;
/** "November 1, 2026" → "1 Nov"; what can't be read for certain stays as the site writes it. `short`: of an earlier year only the year. */
export function chapterDay(date: string | null, now = new Date(), short = false): string {
  const dots = DOTTED.exec(date ?? '');
  if (!date || !(dots || DATED.test(date))) return date ?? '';
  const d = dots ? new Date(Number(dots[3]), Number(dots[2]) - 1, Number(dots[1])) : new Date(date);
  if (Number.isNaN(d.getTime()) || (dots && d.getDate() !== Number(dots[1]))) return date;
  if (short && d.getFullYear() !== now.getFullYear()) return String(d.getFullYear());
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

/** The chapter Read opens. `chapters` is newest first, and may not be there yet. Null: nothing to open is known. */
export function nextChapter(entry: TitleProgress | undefined, chapters: ChapterRef[] | undefined): ChapterRef | null {
  const read = new Set(entry?.readChapters);
  if (entry?.chapterUrl) {
    const i = chapters?.findIndex((c) => c.url === entry.chapterUrl) ?? -1;
    if (i < 0 || !chapters) return { url: entry.chapterUrl, name: entry.chapterName, date: null };
    return (read.has(entry.chapterUrl) && chapters.slice(0, i).findLast((c) => !read.has(c.url))) || chapters[i];
  }
  return chapters?.findLast((c) => !read.has(c.url)) ?? chapters?.[0] ?? null;
}

/** Not read yet, from where you are on. */
function leftIn(entry: TitleProgress | undefined, chapters: ChapterRef[]): number {
  const read = new Set(entry?.readChapters);
  const i = entry?.chapterUrl ? chapters.findIndex((c) => c.url === entry.chapterUrl) : -1;
  return (i < 0 ? chapters : chapters.slice(0, i + 1)).filter((c) => !read.has(c.url)).length;
}

/** The line under a cover. `known`: how many chapters there were when it was last looked at. */
export function mangaLine(entry: TitleProgress | undefined, chapters: ChapterRef[] | undefined, known: number): string {
  const started = !!entry && (!!entry.chapterUrl || entry.readChapters.length > 0);
  if (!started) return chapters?.length || known ? plural(chapters?.length || known, 'chapter') : 'Not started';
  const next = nextChapter(entry, chapters);
  const place = next ? chapterLabel(next.name) : 'Started';
  if (!chapters?.length) return place;
  const left = leftIn(entry, chapters);
  return left ? `${place} · ${left} left` : 'Up to date';
}

/** How much of it you've read, 0 to 1; null when that says nothing. */
export function readPart(entry: TitleProgress | undefined, chapters: ChapterRef[] | undefined): number | null {
  const done = chapters ? readCount(entry, chapters) : 0;
  return chapters && done ? done / chapters.length : null;
}

/** Mark read: the next chapter is read, and your place is the one after it. Null: everything is read. */
export function finishNext(p: Progress, title: TitleRef, chapters: ChapterRef[], now: number): { progress: Progress; chapter: ChapterRef } | null {
  const chapter = nextChapter(p[title.url], chapters);
  if (!chapter || p[title.url]?.readChapters.includes(chapter.url)) return null;
  const marked = markChapters(p, title.url, [chapter.url], true, now);
  const i = chapters.findIndex((c) => c.url === chapter.url);
  return { progress: setPage(marked, title.url, chapters[i - 1] ?? chapter, 0, now, title), chapter };
}

/** A title saved from a search page has no genres (and so no kind) until its own page was read. */
export function learned(saved: SavedTitle, page: TitleDetails): SavedTitle {
  const genres = saved.genres.length ? saved.genres : page.genres;
  const all = page.type && !kindOf({ genres }) ? [...genres, page.type] : genres;
  const cover = saved.cover ?? page.cover;
  return cover === saved.cover && JSON.stringify(all) === JSON.stringify(saved.genres) ? saved : { ...saved, cover, genres: all };
}

// ---- Menus

export const shelfChoices = (items: SavedTitle[]): MenuItem[] => SHELVES.map((s) => ({ id: `move:${s.id}`, label: s.label, checked: items.length > 0 && items.every((i) => i.shelf === s.id) }));

/** `next`: what Read opens, as `chapterLabel` says it. */
export function mangaMenu(items: SavedTitle[], next?: string): MenuItem[] {
  if (items.length !== 1)
    return [
      { id: 'readAll', label: 'Mark all read', icon: 'check' },
      { id: 'move', label: 'Move to', icon: 'bookmark', sub: shelfChoices(items) },
      { id: 'remove', label: `Remove ${items.length} from library`, icon: 'trash-2', keys: 'Del', destructive: true, line: true },
    ];
  return [
    { id: 'read', label: next ? `Read ${next}` : 'Read', icon: 'book-open', keys: 'Enter' },
    { id: 'open', label: 'Open', icon: 'rectangle-horizontal' },
    { id: 'window', label: 'Open in a new window', icon: 'external-link', keys: 'Ctrl Enter' },
    { id: 'readNext', label: next ? `Mark ${next} read` : 'Mark next chapter read', icon: 'check', keys: 'W', line: true },
    { id: 'move', label: 'Move to', icon: 'bookmark', sub: shelfChoices(items) },
    { id: 'readAll', label: 'Mark all read', icon: 'circle-check' },
    { id: 'copy', label: 'Copy link', icon: 'share-2', keys: 'Ctrl C', line: true },
    { id: 'remove', label: 'Remove from library', icon: 'trash-2', keys: 'Del', destructive: true },
  ];
}

export const chapterMenu = (name: string, read: boolean): MenuItem[] => [
  { id: 'read', label: `Read ${chapterLabel(name)}`, icon: 'book-open' },
  { id: read ? 'unmark' : 'mark', label: read ? 'Mark unread' : 'Mark read', icon: 'check', line: true },
  { id: 'upTo', label: 'Read up to here', icon: 'circle-check' },
  { id: 'after', label: 'Mark this and all after it unread', icon: 'rotate-cw' },
];
