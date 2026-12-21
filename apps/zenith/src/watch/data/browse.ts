import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@zenith/api/lib/api';
import type { CatalogPage } from '@zenith/api/lib/types';
import { browsePath, type BrowseFilter } from '@/watch/lib/browse';
import { useWatchSettings } from '@/watch/store/settings';

const LONG = 30 * 60_000;

/** Browse: any country, genre, type and order, endless like the lists. */
export function useBrowse(filter: BrowseFilter, enabled = true) {
  const adult = useWatchSettings().adultTitles;
  return useInfiniteQuery({
    queryKey: ['browse', filter.type, filter.country, filter.genre, filter.sort, filter.tag ?? null, adult],
    staleTime: LONG,
    enabled,
    initialPageParam: 1,
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam, signal }) => api<CatalogPage>(browsePath(filter, pageParam, adult), { auth: false, signal }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}
