import { SITES } from '../sources/sites.ts';
import type { TitleRef } from '../sources/types.ts';

// Where you are in each title. Pure, so tests run it; progress.ts keeps it on the phone.

export interface TitleProgress {
  chapterUrl: string;
  chapterName: string;
  page: number;
  readChapters: string[];
  at: number;
  /** The title itself, so Continue reading can show it even when it isn't saved. */
  title?: TitleRef;
}
export type Progress = Record<string, TitleProgress>;

export function readProgress(saved: unknown): Progress {
  let raw = saved;
  if (typeof saved === 'string') {
    try {
      raw = JSON.parse(saved);
    } catch {
      return {};
    }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Progress = {};
  for (const [url, p] of Object.entries(raw as Record<string, unknown>)) {
    const v = p as Partial<TitleProgress>;
    if (typeof v?.chapterUrl === 'string' && typeof v.chapterName === 'string' && typeof v.page === 'number' && Array.isArray(v.readChapters) && typeof v.at === 'number')
    {
      out[url] = { chapterUrl: v.chapterUrl, chapterName: v.chapterName, page: v.page, readChapters: v.readChapters.filter((c) => typeof c === 'string'), at: v.at };
      if (isTitle(v.title)) out[url].title = v.title;
    }
  }
  return out;
}

const SOURCES = SITES.map((s) => s.id) as string[];
function isTitle(v: unknown): v is TitleRef {
  const t = v as TitleRef | undefined;
  return !!t && typeof t.url === 'string' && typeof t.name === 'string' && SOURCES.includes(t.source) && (t.cover === null || typeof t.cover === 'string') && Array.isArray(t.genres);
}

export function setPage(p: Progress, titleUrl: string, chapter: { url: string; name: string }, page: number, now: number, title?: TitleRef): Progress {
  const prev = p[titleUrl];
  const entry: TitleProgress = { chapterUrl: chapter.url, chapterName: chapter.name, page, readChapters: prev?.readChapters ?? [], at: now };
  const known = title ?? prev?.title;
  if (known) entry.title = { source: known.source, url: known.url, name: known.name, cover: known.cover, genres: known.genres };
  return { ...p, [titleUrl]: entry };
}

/** Titles you've started, latest first. */
export function continueReading(p: Progress): (TitleProgress & { title: TitleRef })[] {
  return Object.values(p)
    .filter((e): e is TitleProgress & { title: TitleRef } => !!e.title && !!e.chapterUrl)
    .sort((a, b) => b.at - a.at);
}

export function markRead(p: Progress, titleUrl: string, chapterUrl: string): Progress {
  const prev = p[titleUrl];
  if (!prev) return p;
  if (prev.readChapters.includes(chapterUrl)) return p;
  return { ...p, [titleUrl]: { ...prev, readChapters: [...prev.readChapters, chapterUrl] } };
}

/**
 * Marks chapters read or unread by hand. A title not started yet gets an entry with no chapter
 * (chapterUrl ''), so the marks are kept without it showing in Continue reading.
 */
export function markChapters(p: Progress, titleUrl: string, chapterUrls: string[], read: boolean, now: number): Progress {
  const prev = p[titleUrl];
  const was = prev?.readChapters ?? [];
  const readChapters = read ? [...was, ...chapterUrls.filter((u, i) => !was.includes(u) && chapterUrls.indexOf(u) === i)] : was.filter((u) => !chapterUrls.includes(u));
  if (prev) return { ...p, [titleUrl]: { ...prev, readChapters } };
  if (!read) return p;
  return { ...p, [titleUrl]: { chapterUrl: '', chapterName: '', page: 0, readChapters, at: now } };
}

/**
 * "I've read up to here": the chapter and every older one are read, and your place moves to the
 * next chapter (or stays on this one when it's the newest). `chapters` is newest first.
 */
export function readUpTo(p: Progress, titleUrl: string, chapters: { url: string; name: string }[], chapterUrl: string, now: number, title?: TitleRef): Progress {
  const i = chapters.findIndex((c) => c.url === chapterUrl);
  if (i < 0) return p;
  const marked = markChapters(p, titleUrl, chapters.slice(i).map((c) => c.url), true, now);
  const place = chapters[i - 1] ?? chapters[i];
  const moved = setPage(marked, titleUrl, place, 0, now, title ?? p[titleUrl]?.title);
  return { ...moved, [titleUrl]: { ...moved[titleUrl], readChapters: marked[titleUrl].readChapters } };
}

/** How many of the listed chapters are read. */
export function readCount(entry: TitleProgress | undefined, chapters: { url: string }[]): number {
  if (!entry) return 0;
  const read = new Set(entry.readChapters);
  return chapters.filter((c) => read.has(c.url)).length;
}
