import { SITES } from '../sources/sites.ts';
import type { TitleRef } from '../sources/types.ts';

// Saved titles. Pure, so tests run it; library.ts keeps it on the phone.

export interface SavedTitle extends TitleRef {
  savedAt: number;
  /** How many chapters the title had when last looked at; more now means new chapters. */
  knownChapters: number;
}

const SOURCES = SITES.map((s) => s.id) as string[];

export function readLibrary(saved: unknown): SavedTitle[] {
  let raw = saved;
  if (typeof saved === 'string') {
    try {
      raw = JSON.parse(saved);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (t): t is SavedTitle =>
      !!t &&
      typeof t === 'object' &&
      typeof t.url === 'string' &&
      typeof t.name === 'string' &&
      SOURCES.includes(t.source) &&
      (t.cover === null || typeof t.cover === 'string') &&
      Array.isArray(t.genres) &&
      typeof t.savedAt === 'number' &&
      typeof t.knownChapters === 'number'
  );
}

export function addSaved(list: SavedTitle[], t: TitleRef, chapters: number, now: number): SavedTitle[] {
  const rest = list.filter((s) => s.url !== t.url);
  return [{ source: t.source, url: t.url, name: t.name, cover: t.cover, genres: t.genres, savedAt: now, knownChapters: chapters }, ...rest];
}

export function removeSaved(list: SavedTitle[], url: string): SavedTitle[] {
  return list.filter((s) => s.url !== url);
}

export function newChapters(saved: SavedTitle, latestCount: number): number {
  return Math.max(0, latestCount - saved.knownChapters);
}
