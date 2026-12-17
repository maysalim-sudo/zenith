import { fetchText } from './http.ts';
import { chapterPageCount, parseChapterImages, parseChapters, parseSearch, parseTitle } from './madara.ts';
import { canShow } from './safety.ts';
import { SITES, siteOf } from './sites.ts';
import type { ChapterRef, SourceId, TitleDetails, TitleRef } from './types.ts';
import { SiteBlocked } from './http.ts';

// The app's one way to read the sites. Every site is read as Madara until it's
// known to be different (Ravenscans' template is checked once it's reachable).

export async function search(source: SourceId, q: string, signal?: AbortSignal): Promise<TitleRef[]> {
  const { base } = siteOf(source);
  const html = await fetchText(source, `${base}/?s=${encodeURIComponent(q).replace(/%20/g, '+')}&post_type=wp-manga`, { signal });
  return parseSearch(html, base, source);
}

export async function getTitle(ref: Pick<TitleRef, 'source' | 'url'>): Promise<TitleDetails> {
  return parseTitle(await fetchText(ref.source, ref.url), ref.url, ref.source);
}

type Fetcher = (site: SourceId, url: string, opts?: { method?: 'GET' | 'POST'; referer?: string }) => Promise<string>;

/**
 * Newest first, every chapter. The list comes from the site's ajax address; some sites split it
 * into pages (`?t=2`…), which are all read. Older sites keep the list on the title page.
 */
export async function getChapters(ref: Pick<TitleRef, 'source' | 'url'>, fetcher: Fetcher = fetchText): Promise<ChapterRef[]> {
  const { base } = siteOf(ref.source);
  const ajax = ref.url.replace(/\/?$/, '/') + 'ajax/chapters/';
  const first = await fetcher(ref.source, ajax, { method: 'POST', referer: ref.url });
  const pages = chapterPageCount(first);
  const lists = [parseChapters(first, base)];
  for (let t = 2; t <= pages; t += 4) {
    const batch = [];
    for (let i = t; i < t + 4 && i <= pages; i++) batch.push(fetcher(ref.source, `${ajax}?t=${i}`, { method: 'POST', referer: ref.url }));
    for (const html of await Promise.all(batch)) lists.push(parseChapters(html, base));
  }
  const seen = new Set<string>();
  const list = lists.flat().filter((c) => !seen.has(c.url) && !!seen.add(c.url));
  if (list.length) return list;
  return parseChapters(await fetcher(ref.source, ref.url), base);
}

export async function getPages(source: SourceId, chapterUrl: string): Promise<string[]> {
  const { base } = siteOf(source);
  return parseChapterImages(await fetchText(source, chapterUrl, { referer: base + '/' }), base);
}

export { safeResults };

export interface SiteResult {
  source: SourceId;
  status: 'ok' | 'blocked' | 'failed';
  results: TitleRef[];
}

/**
 * With adult titles off, a result the search page shows without genres (ManhwaTop's) is
 * checked on its title page before it's shown; one that can't be checked stays hidden.
 */
async function safeResults(results: TitleRef[], adultOn: boolean, details: (r: TitleRef) => Promise<TitleDetails>): Promise<TitleRef[]> {
  if (adultOn) return results.filter((r) => canShow(r, true));
  const checked = await Promise.all(
    results.map(async (r) => {
      if (r.genres.length) return r;
      try {
        return { ...r, genres: (await details(r)).genres };
      } catch {
        return null;
      }
    })
  );
  return checked.filter((r): r is TitleRef => !!r && r.genres.length > 0 && canShow(r, false));
}

/** Searches every site at once and gives each one's answer as soon as it arrives. */
export async function* searchAll(
  q: string,
  adultOn: boolean,
  fetcher: (source: SourceId, q: string) => Promise<TitleRef[]> = search,
  details: (r: TitleRef) => Promise<TitleDetails> = getTitle
): AsyncIterable<SiteResult> {
  const pending = new Map<SourceId, Promise<SiteResult>>();
  for (const site of SITES) {
    pending.set(
      site.id,
      fetcher(site.id, q).then(
        async (results): Promise<SiteResult> => ({ source: site.id, status: 'ok', results: await safeResults(results, adultOn, details) }),
        (err): SiteResult => ({ source: site.id, status: err instanceof SiteBlocked ? 'blocked' : 'failed', results: [] })
      )
    );
  }
  while (pending.size) {
    const done = await Promise.race(pending.values());
    pending.delete(done.source);
    yield done;
  }
}
