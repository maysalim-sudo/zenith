import type { CalendarEpisode, LibraryItem, MediaType, PlaybackPosition } from '@zenith/api/lib/types';
import type { TitleRef } from '../read/sources/types.ts';
import type { TitleProgress } from '../read/store/progressModel.ts';

// Home's rows across shows, movies and manga. Pure, so tests run it.

export type ContinueItem =
  | {
      kind: 'watch';
      key: string;
      at: number;
      mediaType: MediaType;
      tmdbId: number;
      title: string;
      posterPath: string | null;
      season?: number;
      episode?: number;
      seconds: number;
      duration: number;
    }
  | { kind: 'read'; key: string; at: number; title: TitleRef; chapterName: string };

const MAX = 12;

/**
 * What you've started and not finished, newest first: episodes and movies with a saved place
 * (titles in your library, so there's a name and poster), and manga you're reading (pass Read's
 * Continue reading, already without finished or dropped titles).
 */
export function continueItems(
  positions: PlaybackPosition[],
  library: Pick<LibraryItem, 'tmdbId' | 'mediaType' | 'showName' | 'posterPath'>[],
  reading: (TitleProgress & { title: TitleRef })[]
): ContinueItem[] {
  const owned = new Map(library.map((i) => [`${i.mediaType}:${i.tmdbId}`, i]));
  const seen = new Set<string>();
  const watch: ContinueItem[] = [];
  for (const p of positions) {
    const key = `${p.mediaType}:${p.tmdbId}`;
    const item = owned.get(key);
    if (!item || seen.has(key)) continue; // one card per show: its latest place
    seen.add(key);
    watch.push({
      kind: 'watch',
      key: `watch:${key}`,
      at: Date.parse(p.updatedAt) || 0,
      mediaType: p.mediaType,
      tmdbId: p.tmdbId,
      title: item.showName,
      posterPath: item.posterPath,
      season: p.season ?? undefined,
      episode: p.episode ?? undefined,
      seconds: p.seconds,
      duration: p.duration,
    });
  }
  const read: ContinueItem[] = reading.map((r) => ({ kind: 'read', key: `read:${r.title.url}`, at: r.at, title: r.title, chapterName: r.chapterName }));
  return [...watch, ...read].sort((a, b) => b.at - a.at).slice(0, MAX);
}

const day = (iso: string, add: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + add);
  return d.toISOString().slice(0, 10);
};

/** Today where you are, YYYY-MM-DD. */
export const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Episodes airing from `today` (YYYY-MM-DD) to 6 days later, soonest first. */
export function thisWeek(episodes: CalendarEpisode[], today: string): CalendarEpisode[] {
  const last = day(today, 6);
  return episodes.filter((e) => e.airDate >= today && e.airDate <= last).sort((a, b) => a.airDate.localeCompare(b.airDate) || a.episode - b.episode);
}
