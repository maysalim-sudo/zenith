import type { ChapterRef } from '../../sources/types.ts';

// Chapters come newest first, so "next" (the one after this) is the one before it in the list.
export function neighbours(chapters: ChapterRef[], url: string): { prev: ChapterRef | null; next: ChapterRef | null } {
  const i = chapters.findIndex((c) => c.url === url);
  if (i < 0) return { prev: null, next: null };
  return { prev: chapters[i + 1] ?? null, next: chapters[i - 1] ?? null };
}

/** The chapter's number from its name ("Ch. 10.5 - …" → 10.5), or null. */
export function chapterNumber(name: string): number | null {
  const m = /(\d+(?:\.\d+)?)/.exec(name);
  return m ? Number(m[1]) : null;
}

/** Chapters matching what was typed: a number finds that chapter first, then ones starting with it. */
export function findChapters(chapters: ChapterRef[], q: string): ChapterRef[] {
  const query = q.trim().toLowerCase();
  if (!query) return chapters;
  if (/^\d+(\.\d+)?$/.test(query)) {
    const exact = chapters.filter((c) => chapterNumber(c.name) === Number(query));
    const starts = chapters.filter((c) => !exact.includes(c) && String(chapterNumber(c.name) ?? '').startsWith(query));
    return [...exact, ...starts];
  }
  return chapters.filter((c) => c.name.toLowerCase().includes(query));
}

export type ChapterOrder = 'newest' | 'oldest';
/** Sites list chapters newest first. */
export function orderChapters(chapters: ChapterRef[], order: ChapterOrder): ChapterRef[] {
  return order === 'oldest' ? [...chapters].reverse() : chapters;
}
