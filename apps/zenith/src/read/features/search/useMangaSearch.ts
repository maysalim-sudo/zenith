import { useInfiniteQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { backgroundPass } from '@/read/features/cloudflare/backgroundPass';
import { requestPass } from '@/read/features/cloudflare/passStore';
import { getTitle, MissingGenre, safeResults, search, searchAll } from '@/read/sources';
import type { Query } from '@/read/sources/filters';
import { SiteBlocked } from '@/read/sources/http';
import { mergeResults, sortCards, type Card } from '@/read/sources/merge';
import { enabledSites } from '@/read/sources/sites';
import type { SourceId, TitleRef } from '@/read/sources/types';
import { withPass } from '@/read/sources/withPass';
import { getReadingSettings, useReadingSettings } from '@/read/store/settings';

/** How each site is doing for the current search. */
export type SiteState = 'loading' | 'checking' | 'blocked' | 'failed' | 'nogenre' | { count: number };

/** The sites switched on in Settings → Sources, without adult sites while Adult titles is off. */
export function useMySites(): SourceId[] {
  const { sources, adultTitles } = useReadingSettings();
  const key = enabledSites(sources, adultTitles).map((s) => s.id).join(',');
  return useMemo(() => (key ? (key.split(',') as SourceId[]) : []), [key]);
}

/**
 * Every site in `query` is asked at once and matching titles merge into one card. A site behind a
 * Cloudflare check never holds the rest up: it's passed in the background and its cards join when
 * it opens. Asks again when the query changes.
 */
export function useMangaSearch(query: Query, enabled = true) {
  const [cards, setCards] = useState<Card[]>([]);
  const [sites, setSites] = useState<Partial<Record<SourceId, SiteState>>>({});
  const run = useRef(0);
  const { adultTitles } = useReadingSettings();
  const latest = useRef(query);
  latest.current = query;

  const setSite = (id: number, site: SourceId, state: SiteState) => {
    if (run.current === id) setSites((s) => ({ ...s, [site]: state }));
  };
  const add = (id: number, site: SourceId, results: TitleRef[]) => {
    if (run.current !== id) return;
    setCards((c) => mergeResults(c, results));
    setSite(id, site, { count: results.length });
  };

  /** One site on its own: after a pass, or Retry. */
  const searchOne = async (id: number, q: Query, site: SourceId, afterPass = false): Promise<void> => {
    setSite(id, site, 'loading');
    try {
      add(id, site, await safeResults(await search(site, q), getReadingSettings().adultTitles, getTitle));
    } catch (err) {
      if (err instanceof SiteBlocked && !afterPass) return passQuietly(id, q, site);
      setSite(id, site, err instanceof MissingGenre ? 'nogenre' : err instanceof SiteBlocked ? 'blocked' : 'failed');
    }
  };

  /** A blocked site: try the hidden pass first; only a box to tick needs Salim. */
  const passQuietly = async (id: number, q: Query, site: SourceId): Promise<void> => {
    setSite(id, site, 'checking');
    if (await backgroundPass(site)) return searchOne(id, q, site, true);
    setSite(id, site, 'blocked');
  };

  const go = async (q: Query) => {
    const id = ++run.current;
    setCards([]);
    setSites(Object.fromEntries(q.sites.map((s) => [s, 'loading'])));
    for await (const r of searchAll(q, getReadingSettings().adultTitles)) {
      if (run.current !== id) return;
      if (r.status === 'ok') add(id, r.source, r.results);
      else if (r.status === 'blocked') void passQuietly(id, q, r.source);
      else setSite(id, r.source, r.status === 'nogenre' ? 'nogenre' : 'failed');
    }
  };

  const key = JSON.stringify(query);
  useEffect(() => {
    if (enabled) void go(latest.current);
    // Whatever is still on its way for it is no longer wanted.
    return () => void run.current++;
  }, [key, adultTitles, enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  const asked = enabledSites(query.sites, adultTitles).map((s) => s.id);
  return {
    cards: useMemo(() => sortCards(cards), [cards]),
    sites,
    asked,
    loading: asked.some((s) => (sites[s] ?? 'loading') === 'loading' || sites[s] === 'checking'),
    /** The same search once more. */
    again: () => void go(latest.current),
    retry: (site: SourceId) => void searchOne(run.current, latest.current, site),
    /** The check window, for a site that needs a box ticked. */
    pass: async (site: SourceId): Promise<void> => {
      const id = run.current;
      setSite(id, site, 'checking');
      if (await requestPass(site)) return searchOne(id, latest.current, site, true);
      setSite(id, site, 'blocked');
    },
  };
}

/** All of one site's results, the next page as you scroll. */
export function useSiteResults(source: SourceId, query: Query, enabled = true) {
  const { adultTitles } = useReadingSettings();
  const pages = useInfiniteQuery({
    queryKey: ['read', 'browse', source, query, adultTitles],
    enabled,
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      let raw: TitleRef[];
      try {
        raw = await withPass(source, () => search(source, query, pageParam), requestPass);
      } catch (err) {
        // Past the last page some sites answer "not found": that's the end, not a failure.
        if (pageParam > 1 && err instanceof Error && / 404$/.test(err.message)) return { raw: 0, urls: [] as string[], results: [] };
        throw err;
      }
      return { raw: raw.length, urls: raw.map((r) => r.url), results: await safeResults(raw, adultTitles, getTitle) };
    },
    // A page with nothing on it, or nothing new (some sites repeat their last page), is the end.
    getNextPageParam: (last, all, page) => {
      if (!last.raw) return undefined;
      const before = new Set(all.slice(0, -1).flatMap((p) => p.urls));
      return last.urls.some((u) => !before.has(u)) ? page + 1 : undefined;
    },
  });
  // The same title on two pages shows once.
  const items = useMemo(() => {
    const seen = new Set<string>();
    return (pages.data?.pages ?? []).flatMap((p) => p.results).filter((r) => !seen.has(r.url) && !!seen.add(r.url));
  }, [pages.data]);
  return { pages, items };
}
