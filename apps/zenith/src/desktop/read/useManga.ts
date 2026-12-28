import { useQueries, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { getChapters, getPages, getTitle } from '@/read/sources';
import type { ChapterRef, SourceId, TitleDetails, TitleRef } from '@/read/sources/types';
import { getLibrary, libraryStore } from '@/read/store/library';
import { learned } from './view';

// What a shelf asks the sites for by itself. Unlike opening a title, it never brings up a site's
// check: that would be a window for something you didn't click.

const quiet = { retry: 0, staleTime: 10 * 60_000 } as const;
const AT_ONCE = 6;

/** Every title's chapters, a few titles at a time. */
export function useShelfChapters(items: TitleRef[]): Map<string, ChapterRef[]> {
  const [room, setRoom] = useState(AT_ONCE);
  const latest = useQueries({
    queries: items.map((i, n) => ({ queryKey: ['read', 'chapters', i.url], queryFn: () => getChapters(i), enabled: n < room, ...quiet })),
    combine: (all) => ({ lists: all.map((q) => q.data), settled: all.filter((q) => q.data || q.isError).length }),
  });
  useEffect(() => setRoom((r) => Math.max(r, latest.settled + AT_ONCE)), [latest.settled]);
  return useMemo(() => new Map(items.flatMap((i, n) => (latest.lists[n] ? [[i.url, latest.lists[n]] as const] : []))), [items, latest.lists]);
}

export const useQuietChapters = (t: TitleRef, enabled: boolean) => useQuery({ queryKey: ['read', 'chapters', t.url], queryFn: () => getChapters(t), enabled, ...quiet });
export const useQuietTitle = (t: TitleRef, enabled: boolean) => useQuery({ queryKey: ['read', 'title', t.url], queryFn: () => getTitle(t), enabled, retry: 0, staleTime: 60 * 60_000 });
/** The pages of the chapter you're in: how many there are, and it opens at once. */
export const useQuietPages = (source: SourceId, chapter: string, enabled: boolean) => useQuery({ queryKey: ['read', 'pages', chapter], queryFn: () => getPages(source, chapter), enabled: enabled && !!chapter, retry: 0, staleTime: 60 * 60_000 });

/** A title saved from a search page learns its cover and genres from its own page. */
export function useLearn(page: TitleDetails | undefined) {
  useEffect(() => {
    if (!page) return;
    const list = getLibrary();
    const next = list.map((s) => (s.url === page.url ? learned(s, page) : s));
    if (next.some((s, i) => s !== list[i])) libraryStore.set(next);
  }, [page]);
}
