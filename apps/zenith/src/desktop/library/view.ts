import type { LibraryItem, Status, UpNextEntry } from '@zenith/api/lib/types';
import { daysUntil, itemKey, parseDay, plural } from '@zenith/api/lib/format';

// What is on a shelf, in which order, and what is written under it. Pure, so tests run it.

export type Kind = 'all' | 'tv' | 'movie' | 'anime';
export type SortKey = 'watched' | 'added' | 'title' | 'kind' | 'length' | 'year' | 'rating' | 'genre' | 'left';

export interface ShelfView {
  kind: Kind;
  genre: string | null;
  year: number | null;
  /** 1 to 10, two for each star. */
  minRating: number | null;
  /** Words to find in the titles. */
  text: string;
  sort: SortKey;
  desc: boolean;
}

export const FIRST_VIEW: ShelfView = { kind: 'all', genre: null, year: null, minRating: null, text: '', sort: 'watched', desc: true };

/** Which way round each order starts: newest and best first, A first, fewest left first. */
const STARTS_DESC: Record<SortKey, boolean> = { watched: true, added: true, title: false, kind: false, length: false, year: true, rating: true, genre: false, left: false };
export const SORTS: { key: SortKey; label: string }[] = [
  { key: 'watched', label: 'Last watched' },
  { key: 'added', label: 'Date added' },
  { key: 'title', label: 'Title' },
  { key: 'year', label: 'Year' },
  { key: 'length', label: 'Length' },
  { key: 'rating', label: 'Your rating' },
  { key: 'left', label: 'Episodes left' },
  { key: 'kind', label: 'Kind' },
  { key: 'genre', label: 'Genre' },
];
export const KIND_LABEL: Record<Kind, string> = { all: 'All', tv: 'Shows', movie: 'Movies', anime: 'Anime' };

export const sortBy = (view: ShelfView, key: SortKey): ShelfView => ({ ...view, sort: key, desc: view.sort === key ? !view.desc : STARTS_DESC[key] });

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const keyOf = (i: LibraryItem) => itemKey(i.mediaType, i.tmdbId);

export const kindName = (i: LibraryItem) => (i.mediaType === 'movie' ? 'Movie' : i.isAnime ? 'Anime' : 'Show');

function ofKind(i: LibraryItem, kind: Kind) {
  if (kind === 'all') return true;
  if (kind === 'anime') return Boolean(i.isAnime);
  return kind === 'movie' ? i.mediaType === 'movie' : i.mediaType === 'tv' && !i.isAnime;
}

export const kindsOn = (items: LibraryItem[]): Kind[] => (['all', 'tv', 'movie', 'anime'] as const).filter((k) => k === 'all' || items.some((i) => ofKind(i, k)));
export const genresOn = (items: LibraryItem[]) => [...new Set(items.flatMap((i) => i.genres ?? []))].sort(collator.compare);
export const yearsOn = (items: LibraryItem[]) => [...new Set(items.flatMap((i) => i.year ?? []))].sort((a, b) => b - a);

const at = (s: string | null | undefined) => (s && Date.parse(s)) || null;
/** The usual length of an episode, for shows whose own isn't known (only to put them in order). */
const EPISODE = 45;

function valueOf(i: LibraryItem, key: SortKey, left: Map<string, number>): string | number | null {
  switch (key) {
    case 'watched':
      return at(i.lastWatchedAt) ?? at(i.createdAt);
    case 'added':
      return at(i.createdAt);
    case 'title':
      return i.showName;
    case 'kind':
      return kindName(i);
    case 'length':
      return i.mediaType === 'movie' ? i.runtime || null : i.totalEpisodes ? i.totalEpisodes * (i.runtime || EPISODE) : null;
    case 'year':
      return i.year || null;
    case 'rating':
      return i.rating || null;
    case 'genre':
      return i.genres?.[0] ?? null;
    case 'left':
      return left.get(keyOf(i)) ?? null;
  }
}

export function shelfItems(items: LibraryItem[], shelf: Status, view: ShelfView, left: Map<string, number>, hidden: Set<string>): LibraryItem[] {
  const words = fold(view.text);
  const on = items.filter(
    (i) =>
      i.status === shelf &&
      !hidden.has(keyOf(i)) &&
      ofKind(i, view.kind) &&
      (!view.genre || i.genres?.includes(view.genre)) &&
      (!view.year || i.year === view.year) &&
      (!view.minRating || (i.rating ?? 0) >= view.minRating) &&
      (!words || fold(i.showName).includes(words))
  );
  const turn = view.desc ? -1 : 1;
  return on
    .map((i) => ({ i, v: valueOf(i, view.sort, left) }))
    .sort((a, b) => {
      // No value: last, whichever way round.
      if (a.v === null || b.v === null) return Number(a.v === null) - Number(b.v === null) || collator.compare(a.i.showName, b.i.showName);
      const by = typeof a.v === 'number' && typeof b.v === 'number' ? a.v - b.v : collator.compare(String(a.v), String(b.v));
      return by * turn || collator.compare(a.i.showName, b.i.showName);
    })
    .map(({ i }) => i);
}

export const epName = (e: { season: number; episode: number }) => `S${e.season} E${e.episode}`;

const day = (date: string) => {
  const n = daysUntil(date);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  return parseDay(date).toLocaleDateString(undefined, n > 1 && n < 7 ? { weekday: 'short' } : { day: 'numeric', month: 'short' });
};

/** The line under a title: where you are, or what it is. */
export function cardLine(item: LibraryItem, entry: UpNextEntry | undefined): string {
  if (item.mediaType === 'movie') return item.year ? String(item.year) : 'Movie';
  if (entry?.next?.aired) return `${epName(entry.next)} · ${entry.remaining} left`;
  if (entry?.nextToAir?.airDate && daysUntil(entry.nextToAir.airDate) >= 0) return `Next: ${day(entry.nextToAir.airDate)}`;
  if (entry?.status === 'waiting' || item.status === 'waiting') return 'Up to date';
  const seen = item.progress.totalEpisodesWatched ?? 0;
  const total = item.totalEpisodes ?? 0;
  if (seen && total && item.status !== 'completed') return `${seen} of ${total} watched`;
  return total ? plural(total, 'episode') : item.year ? String(item.year) : 'Show';
}

/** The next episode came out in the last week. */
export function isNew(entry: UpNextEntry | undefined): boolean {
  if (!entry?.next?.aired || !entry.next.airDate) return false;
  const n = daysUntil(entry.next.airDate);
  return n <= 0 && n >= -7;
}

/** How much of it you've seen, 0 to 1; null when that says nothing. */
export function seenPart(item: LibraryItem): number | null {
  const seen = item.progress.totalEpisodesWatched ?? 0;
  return item.mediaType === 'tv' && seen && item.totalEpisodes && item.status !== 'completed' ? Math.min(1, seen / item.totalEpisodes) : null;
}

export function minutesLeft(entry: UpNextEntry): number | null {
  if (!entry.remaining) return 0;
  const usual = entry.show.runtime;
  if (!usual) return null;
  return (entry.next?.runtime || usual) + (entry.remaining - 1) * usual;
}

export function clock(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}

export function lengthLabel(i: LibraryItem): string {
  if (i.mediaType === 'movie') return i.runtime ? clock(i.runtime) : '';
  return i.totalEpisodes ? plural(i.totalEpisodes, 'episode') : '';
}

export function addedLabel(added: string | undefined, now = new Date()): string {
  if (!at(added)) return '';
  const d = new Date(added!);
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86_400_000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', weekday: days > 1 && days < 7 ? 'short' : undefined, year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}

const GAP = 16;
const GAP_MAX = 28;

/** As many posters beside each other as fit; the room that's over goes between them, then into them. */
export function gridColumns(width: number, poster: number): { columns: number; gap: number; poster: number } {
  const columns = Math.max(1, Math.floor((width + GAP) / (poster + GAP)));
  if (columns === 1) return { columns, gap: GAP, poster };
  const gap = Math.min(GAP_MAX, (width - columns * poster) / (columns - 1));
  return { columns, gap, poster: gap < GAP_MAX ? poster : (width - (columns - 1) * gap) / columns };
}
