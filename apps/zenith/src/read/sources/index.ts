import { fetchText } from './http.ts';
import { chapterPageCount, mangaPostId, parseChapterImages, parseChapters, parseGenres, parseSearch, parseTitle } from './madara.ts';
import { DEFAULT_QUERY, matchesGenres, namesOn, searchUrl, type Genre, type Query } from './filters.ts';
import { parseThemesiaChapters, parseThemesiaGenres, parseThemesiaImages, parseThemesiaSearch, parseThemesiaTitle, themesiaSearchUrl } from './themesia.ts';
import { canShow } from './safety.ts';
import { SITES, siteOf } from './sites.ts';
import type { ChapterRef, SourceId, TitleDetails, TitleRef } from './types.ts';

type Fetcher = (site: SourceId, url: string, opts?: { method?: 'GET' | 'POST'; referer?: string; signal?: AbortSignal; body?: string }) => Promise<string>;
import { SiteBlocked } from './http.ts';

// The app's one way to read the sites. Every site is read as Madara until it's
// known to be different (Ravenscans' template is checked once it's reachable).

/** The site has no genre by one of the chosen names, so nothing there can match. */
export class MissingGenre extends Error {
  constructor(source: SourceId) {
    super(`${source} doesn't list one of the chosen genres`);
    this.name = 'MissingGenre';
  }
}

const genreCache = new Map<SourceId, Promise<Genre[]>>();
/** A site's genres, from its advanced search page; read once per run of the app. */
export function getGenres(source: SourceId, fetcher: Fetcher = fetchText): Promise<Genre[]> {
  let p = genreCache.get(source);
  if (!p) {
    const site = siteOf(source);
    p = site.template === 'themesia' ? fetcher(source, `${site.base}/manga/`).then(parseThemesiaGenres) : fetcher(source, `${site.base}/?s=&post_type=wp-manga`).then(parseGenres);
    p.catch(() => genreCache.delete(source));
    genreCache.set(source, p);
  }
  return p;
}

const toQuery = (q: Query | string): Query => (typeof q === 'string' ? { ...DEFAULT_QUERY, text: q } : q);

/** One page of a site's results for the words and filters; no words browses the site. */
export async function search(
  source: SourceId,
  query: Query | string,
  page = 1,
  signal?: AbortSignal,
  fetcher: Fetcher = fetchText,
  genresOf: (s: SourceId) => Promise<Genre[]> = (s) => getGenres(s, fetcher)
): Promise<TitleRef[]> {
  const q = toQuery(query);
  const site = siteOf(source);
  const wanted = [...q.types, ...q.genres];
  const genres = wanted.length ? await genresOf(source) : [];
  if (site.template === 'themesia') {
    const url = themesiaSearchUrl(site, q, genres, page);
    if (!url) throw new MissingGenre(source);
    const results = parseThemesiaSearch(await fetcher(source, url, { signal }), site.base, source);
    // Several types at once: the site filters one, so the rest is checked here.
    const types = q.types.map((ty) => ty.toLowerCase());
    return types.length > 1 ? results.filter((r) => !r.type || types.includes(r.type.toLowerCase())) : results;
  }
  const url = searchUrl(site, q, genres, page);
  if (!url) throw new MissingGenre(source);
  const results = parseSearch(await fetcher(source, url, { signal }), site.base, source);
  return results.filter((r) => matchesGenres(r, wanted.map((w) => namesOn(site, w, genres) ?? [w])));
}

export async function getTitle(ref: Pick<TitleRef, 'source' | 'url'>): Promise<TitleDetails> {
  const html = await fetchText(ref.source, ref.url);
  return siteOf(ref.source).template === 'themesia' ? parseThemesiaTitle(html, ref.url, ref.source) : parseTitle(html, ref.url, ref.source);
}


/**
 * Newest first, every chapter. The list comes from the site's ajax address; some sites split it
 * into pages (`?t=2`…), which are all read. Older sites keep the list on the title page.
 */
export async function getChapters(ref: Pick<TitleRef, 'source' | 'url'>, fetcher: Fetcher = fetchText): Promise<ChapterRef[]> {
  const { base, template } = siteOf(ref.source);
  if (template === 'themesia') return parseThemesiaChapters(await fetcher(ref.source, ref.url), base);
  const ajax = ref.url.replace(/\/?$/, '/') + 'ajax/chapters/';
  // Some sites don't have this address (it answers 404): they're asked the older ways below.
  const first = await fetcher(ref.source, ajax, { method: 'POST', referer: ref.url }).catch(() => '');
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
  // Older sites keep the list on the title page (Hizo Manga)...
  const page = await fetcher(ref.source, ref.url);
  const onPage = parseChapters(page, base);
  if (onPage.length) return onPage;
  // ...or hand it out through admin-ajax, by the title's number (Niji).
  const id = mangaPostId(page);
  if (!id) return [];
  const html = await fetcher(ref.source, `${base}/wp-admin/admin-ajax.php`, { method: 'POST', referer: ref.url, body: `action=manga_get_chapters&manga=${id}` });
  return parseChapters(html, base);
}

export async function getPages(source: SourceId, chapterUrl: string): Promise<string[]> {
  const { base, template } = siteOf(source);
  const html = await fetchText(source, chapterUrl, { referer: base + '/' });
  return template === 'themesia' ? parseThemesiaImages(html, base) : parseChapterImages(html, base);
}

export { safeResults };

export interface SiteResult {
  source: SourceId;
  status: 'ok' | 'blocked' | 'failed' | 'nogenre';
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
  query: Query | string,
  adultOn: boolean,
  fetcher: (source: SourceId, q: Query) => Promise<TitleRef[]> = (s, q) => search(s, q),
  details: (r: TitleRef) => Promise<TitleDetails> = getTitle
): AsyncIterable<SiteResult> {
  const q = toQuery(query);
  const pending = new Map<SourceId, Promise<SiteResult>>();
  for (const site of SITES.filter((s) => q.sites.includes(s.id))) {
    pending.set(
      site.id,
      fetcher(site.id, q).then(
        async (results): Promise<SiteResult> => ({ source: site.id, status: 'ok', results: await safeResults(results, adultOn, details) }),
        (err): SiteResult => ({ source: site.id, status: err instanceof SiteBlocked ? 'blocked' : err instanceof MissingGenre ? 'nogenre' : 'failed', results: [] })
      )
    );
  }
  while (pending.size) {
    const done = await Promise.race(pending.values());
    pending.delete(done.source);
    yield done;
  }
}
