import { useMemo } from 'react';
import { useLibrary } from '@zenith/api/data/library';
import { itemKey } from '@zenith/api/lib/format';
import { canShow } from '@/read/sources/safety';
import { onShelf, SHELVES, useLibrary as useMangaLibrary } from '@/read/store/library';
import { useReadingSettings } from '@/read/store/settings';
import { usePendingRemovals } from '@/store/pendingRemoval';
import { watchCounts, type PageId } from './pages';

/** How many titles are on each shelf, as the shelves themselves show them. */
export function useCounts(): Partial<Record<PageId, number>> {
  const { data } = useLibrary();
  const pending = usePendingRemovals();
  const manga = useMangaLibrary();
  const { adultTitles } = useReadingSettings();
  return useMemo(() => {
    const watch = watchCounts((data ?? []).filter((i) => !pending.has(itemKey(i.mediaType, i.tmdbId))));
    const seen = manga.filter((m) => canShow(m, adultTitles));
    return Object.fromEntries([...Object.entries(watch).map(([s, n]) => [`watch:${s}`, n]), ...SHELVES.map((s) => [`read:${s.id}`, onShelf(seen, s.id).length])]);
  }, [data, pending, manga, adultTitles]);
}
