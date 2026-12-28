import type { LibraryItem, UpNextEntry } from '@zenith/api/lib/types';
import type { UpNextKind, UpNextSort } from '../store/prefs.ts';

// The order Up Next stands in, on the phone's Home and on the desktop's Tonight. Pure, so tests run it.

const airKey = (e: UpNextEntry) => e.next?.airDate ?? '';

export function sortEntries(entries: UpNextEntry[], sort: UpNextSort) {
  const list = [...entries];
  switch (sort) {
    case 'newest':
      return list.sort((a, b) => airKey(b).localeCompare(airKey(a)));
    case 'oldest':
      return list.sort((a, b) => airKey(a).localeCompare(airKey(b)));
    case 'title':
      return list.sort((a, b) => a.show.showName.localeCompare(b.show.showName));
    case 'total':
      return list.sort((a, b) => b.totalEpisodes - a.totalEpisodes);
    case 'left':
      return list.sort((a, b) => a.remaining - b.remaining);
    default:
      return list.sort((a, b) => (b.show.lastWatchedAt ?? '').localeCompare(a.show.lastWatchedAt ?? ''));
  }
}

/** The films Up Next offers: on your list and not seen. */
export const isFilmUpNext = (i: LibraryItem) => i.mediaType === 'movie' && !i.isWatched && ['plan_to_watch', 'watching'].includes(i.status);

export interface UpNextRow {
  item: LibraryItem;
  entry?: UpNextEntry;
}

/** Shows and films in one list. The orders are about episodes, so films follow, last added first; by name they mix. */
export function upNextRows(shows: UpNextEntry[], films: LibraryItem[], kind: 'all' | UpNextKind, sort: UpNextSort, first: UpNextKind): UpNextRow[] {
  const tv: UpNextRow[] = kind === 'movie' ? [] : sortEntries(shows, sort).map((entry) => ({ item: entry.show, entry }));
  const film: UpNextRow[] = kind === 'tv' ? [] : [...films].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')).map((item) => ({ item }));
  if (sort === 'title') return [...tv, ...film].sort((a, b) => a.item.showName.localeCompare(b.item.showName));
  return first === 'movie' ? [...film, ...tv] : [...tv, ...film];
}
