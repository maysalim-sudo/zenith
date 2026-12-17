import { SITES } from '../sources/sites.ts';
import type { TitleRef } from '../sources/types.ts';

// Saved titles. Pure, so tests run it; library.ts keeps it on the phone.

export type Shelf = 'reading' | 'planned' | 'onhold' | 'completed' | 'dropped';
export const SHELVES: { id: Shelf; label: string }[] = [
  { id: 'reading', label: 'Reading' },
  { id: 'planned', label: 'Plan to read' },
  { id: 'onhold', label: 'On hold' },
  { id: 'completed', label: 'Completed' },
  { id: 'dropped', label: 'Dropped' },
];
const SHELF_IDS = SHELVES.map((s) => s.id) as string[];

export interface SavedTitle extends TitleRef {
  shelf: Shelf;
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
  return raw
    .filter(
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
    )
    // Titles saved before shelves existed go on Reading.
    .map((t) => (SHELF_IDS.includes(t.shelf) ? t : { ...t, shelf: 'reading' as const }));
}

export function addSaved(list: SavedTitle[], t: TitleRef, chapters: number, now: number, shelf: Shelf = 'reading'): SavedTitle[] {
  const rest = list.filter((s) => s.url !== t.url);
  return [{ source: t.source, url: t.url, name: t.name, cover: t.cover, genres: t.genres, shelf, savedAt: now, knownChapters: chapters }, ...rest];
}

export function removeSaved(list: SavedTitle[], url: string): SavedTitle[] {
  return list.filter((s) => s.url !== url);
}

export function newChapters(saved: SavedTitle, latestCount: number): number {
  return Math.max(0, latestCount - saved.knownChapters);
}

export function setShelf(list: SavedTitle[], url: string, shelf: Shelf): SavedTitle[] {
  return list.map((s) => (s.url === url ? { ...s, shelf } : s));
}

export function onShelf(list: SavedTitle[], shelf: Shelf): SavedTitle[] {
  return list.filter((s) => s.shelf === shelf);
}

/** Continue reading without the titles you've finished or dropped. */
export function stillReading<T extends { title: TitleRef }>(entries: T[], library: SavedTitle[]): T[] {
  const done = new Set(library.filter((s) => s.shelf === 'completed' || s.shelf === 'dropped').map((s) => s.url));
  return entries.filter((e) => !done.has(e.title.url));
}
