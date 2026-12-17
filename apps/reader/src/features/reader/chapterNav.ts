import type { ChapterRef } from '../../sources/types.ts';

// Chapters come newest first, so "next" (the one after this) is the one before it in the list.
export function neighbours(chapters: ChapterRef[], url: string): { prev: ChapterRef | null; next: ChapterRef | null } {
  const i = chapters.findIndex((c) => c.url === url);
  if (i < 0) return { prev: null, next: null };
  return { prev: chapters[i + 1] ?? null, next: chapters[i - 1] ?? null };
}
