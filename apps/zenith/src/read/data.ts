import { useQuery } from '@tanstack/react-query';
import { getChapters, getPages, getTitle } from '@/read/sources';
import { withPass as passThen } from '@/read/sources/withPass';
import type { SourceId } from '@/read/sources/types';
import { requestPass } from '@/read/features/cloudflare/passStore';

// Reading the sites through React Query. A Cloudflare check on the way pauses
// the request for the in-app pass, then tries once more.

const withPass = <T,>(site: SourceId, load: () => Promise<T>) => passThen(site, load, requestPass);

const HOUR = 60 * 60_000;

export const useTitle = (source: SourceId, url: string) =>
  useQuery({ queryKey: ['read', 'title', url], staleTime: HOUR, queryFn: () => withPass(source, () => getTitle({ source, url })) });

export const chaptersQuery = (source: SourceId, url: string) => ({ queryKey: ['read', 'chapters', url], staleTime: 10 * 60_000, queryFn: () => withPass(source, () => getChapters({ source, url })) });
export const useChapters = (source: SourceId, url: string, enabled = true) => useQuery({ ...chaptersQuery(source, url), enabled });

export const usePages = (source: SourceId, chapterUrl: string) =>
  useQuery({ queryKey: ['read', 'pages', chapterUrl], staleTime: HOUR, queryFn: () => withPass(source, () => getPages(source, chapterUrl)) });
