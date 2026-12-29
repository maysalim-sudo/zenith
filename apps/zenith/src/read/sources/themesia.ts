import { parse } from 'node-html-parser';
import { absolute, clean, genresIn, imageOf, said } from './madara.ts';
import { namesOn, slugsOf, type Genre, type Query, type Sort } from './filters.ts';
import type { Site } from './sites.ts';
import type { ChapterRef, SourceId, TitleDetails, TitleRef } from './types.ts';

// Reads sites built on the WordPress "mangareader" theme (Ravenscans). Written for this app from
// the site's own pages; pure (HTML text in, data out), so tests run it against saved pages.

const ORDER: Record<Exclude<Sort, 'auto'>, string> = {
  relevance: '',
  latest: 'update',
  trending: 'popular',
  rating: 'popular', // the theme has no rating order
  alphabet: 'title',
  new: 'latest',
};

/** The site's browse address for this query and page, or null when it lacks a chosen genre. */
export function themesiaSearchUrl(site: Site, q: Query, genres: Genre[], page: number): string | null {
  const wanted = q.genres.map((name) => namesOn(site, name, genres));
  if (wanted.some((names) => !names)) return null;
  const ids = wanted.map((names) => slugsOf(names!.slice(0, 1), genres)[0]).filter(Boolean);
  const params = new URLSearchParams();
  if (q.text.trim()) params.set('title', q.text.trim());
  for (const id of ids) params.append('genre[]', id);
  // One type the site can filter; several are filtered by the app from each result's type.
  if (q.types.length === 1) params.set('type', q.types[0].toLowerCase());
  if (q.status !== 'any') params.set('status', q.status);
  const sort = q.sort === 'auto' ? (q.text.trim() ? 'relevance' : 'trending') : q.sort;
  params.set('order', ORDER[sort]);
  if (page > 1) params.set('page', String(page));
  return `${site.base}/manga/?${params.toString()}`;
}

/** Results of a search or browse page: the main list only, not the sidebar's. */
export function parseThemesiaSearch(html: string, base: string, source: SourceId): TitleRef[] {
  const list = parse(html).querySelector('.listupd');
  if (!list) return [];
  const out: TitleRef[] = [];
  for (const box of list.querySelectorAll('.bsx')) {
    const a = box.querySelector('a');
    const url = absolute(a?.getAttribute('href'), base);
    if (!a || !url) continue;
    const name = clean(box.querySelector('.tt')?.text ?? a.getAttribute('title') ?? '');
    const typeClass = box.querySelector('span.type')?.classNames.split(/\s+/).find((c) => c !== 'type');
    out.push({ source, url, name, cover: imageOf(box.querySelector('img'), base), genres: [], ...(typeClass ? { type: typeClass } : {}) });
  }
  return out;
}

export function parseThemesiaTitle(html: string, url: string, source: SourceId): TitleDetails {
  const root = parse(html);
  const base = new URL(url).origin;
  // "Status Ongoing", "Type Manhwa": one line each, the word and what it says.
  const fact = (name: string) =>
    said(root.querySelectorAll('.imptdt').map((l) => clean(l.text)).find((l) => l.toLowerCase().startsWith(`${name} `))?.slice(name.length));
  return {
    source,
    url,
    name: clean(root.querySelector('h1.entry-title')?.text ?? ''),
    cover: imageOf(root.querySelector('.thumb img, .bigcover img'), base),
    genres: genresIn(root, '.mgen a'),
    description: clean(root.querySelector('.entry-content[itemprop="description"], .entry-content-single')?.text ?? ''),
    author: fact('author'),
    status: fact('status'),
    type: fact('type'),
  };
}

/** Newest first, as the site lists them. */
export function parseThemesiaChapters(html: string, base: string): ChapterRef[] {
  const out: ChapterRef[] = [];
  for (const li of parse(html).querySelectorAll('#chapterlist li')) {
    const a = li.querySelector('a');
    const url = absolute(a?.getAttribute('href'), base);
    if (!url) continue;
    const name = clean(li.querySelector('.chapternum')?.text ?? a?.text ?? '');
    const date = clean(li.querySelector('.chapterdate')?.text ?? '');
    out.push({ url, name, date: date || null });
  }
  return out;
}

/** The chapter's images: the theme's reader keeps them in a script; the page's own <img>s are the fallback. */
export function parseThemesiaImages(html: string, base: string): string[] {
  const m = /ts_reader\.run\((\{[\s\S]*?\})\);/.exec(html);
  if (m) {
    try {
      const data = JSON.parse(m[1]) as { sources?: { images?: string[] }[] };
      const images = data.sources?.find((s) => s.images?.length)?.images ?? [];
      const urls = images.map((u) => absolute(u, base)).filter((u): u is string => !!u);
      if (urls.length) return [...new Set(urls)];
    } catch {
      // fall through to the page's images
    }
  }
  const imgs = parse(html).querySelectorAll('#readerarea img').map((img) => imageOf(img, base));
  return imgs.filter((u, i, all): u is string => !!u && all.indexOf(u) === i);
}

/** The genres the browse page offers: the site's id and the name it shows. */
export function parseThemesiaGenres(html: string): Genre[] {
  const out = new Map<string, string>();
  const root = parse(html);
  for (const input of root.querySelectorAll('input[name="genre[]"]')) {
    const id = input.getAttribute('value')?.trim();
    const forId = input.getAttribute('id');
    const name = clean((forId ? root.querySelector(`label[for="${forId}"]`) : input.parentNode?.querySelector('label'))?.text ?? '');
    if (id && name && !out.has(id)) out.set(id, name);
  }
  return [...out].map(([slug, name]) => ({ slug, name }));
}
