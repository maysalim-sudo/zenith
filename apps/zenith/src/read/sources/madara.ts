import { parse, type HTMLElement } from 'node-html-parser';
import type { ChapterRef, SourceId, TitleDetails, TitleRef } from './types.ts';

// Reads pages of sites built on the WordPress "Madara" manga template.
// Pure (HTML text in, data out), so tests run it against saved pages.

export const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

/** An address from the page, trimmed and made absolute; null when there's nothing usable. */
export function absolute(value: string | undefined, base: string): string | null {
  const v = value?.trim();
  if (!v || v.startsWith('data:')) return null;
  try {
    return new URL(v, base + '/').href;
  } catch {
    return null;
  }
}

/** The real picture behind an <img>: lazy-loading sites keep it in data-* and show a placeholder. */
export function imageOf(img: HTMLElement | null, base: string): string | null {
  if (!img) return null;
  const srcset = img.getAttribute('data-srcset') ?? img.getAttribute('srcset');
  const candidates = [img.getAttribute('data-src'), img.getAttribute('data-lazy-src'), srcset?.trim().split(/\s+/)[0], img.getAttribute('src')];
  for (const c of candidates) {
    const url = absolute(c, base);
    if (url && !/\/loading[^/]*\.svg$|\.svg$/i.test(url)) return url;
  }
  return null;
}

/** A heading's own words, without the "HOT" / "NEW" badges some sites put inside it. */
function headingText(el: HTMLElement | null): string {
  if (!el) return '';
  const copy = parse(el.outerHTML);
  copy.querySelectorAll('.manga-title-badges, span[class*="badge"]').forEach((b) => b.remove());
  return clean(copy.text);
}

export const genresIn = (root: HTMLElement, selector: string) =>
  root.querySelectorAll(selector).map((a) => clean(a.text)).filter(Boolean);

export function parseSearch(html: string, base: string, source: SourceId): TitleRef[] {
  const root = parse(html);
  const out: TitleRef[] = [];
  const seen = new Set<string>();
  const add = (t: TitleRef) => {
    if (seen.has(t.url)) return;
    seen.add(t.url);
    out.push(t);
  };
  for (const item of root.querySelectorAll('.c-tabs-item__content')) {
    const link = item.querySelector('.post-title a');
    const url = absolute(link?.getAttribute('href'), base);
    if (!link || !url) continue;
    add({ source, url, name: clean(link.text), cover: imageOf(item.querySelector('.tab-thumb img'), base), genres: genresIn(item, '.mg_genres .summary-content a') });
  }
  // Newer Madara versions show results as a grid of cards instead (ArHentai, ArbX Comix).
  if (!out.length) {
    for (const item of root.querySelectorAll('.page-item-detail')) {
      const link = item.querySelector('.post-title a, h3 a, .item-summary a');
      const url = absolute(link?.getAttribute('href'), base);
      if (!link || !url) continue;
      add({ source, url, name: clean(link.text), cover: imageOf(item.querySelector('.item-thumb img, img'), base), genres: [] });
    }
  }
  return out;
}

/** The genres a site's advanced search offers: slug and the name it shows, each slug once. */
export function parseGenres(html: string): { slug: string; name: string }[] {
  const out = new Map<string, string>();
  for (const input of parse(html).querySelectorAll('input[name="genre[]"]')) {
    const slug = input.getAttribute('value')?.trim();
    const name = clean(input.parentNode?.querySelector('label')?.text ?? '');
    if (slug && name && !out.has(slug)) out.set(slug, name);
  }
  return [...out].map(([slug, name]) => ({ slug, name }));
}

/** "OnGoing" → "Ongoing"; the sites' words for not known ("Updating", "N/A") → nothing. */
export function said(value: string | undefined): string | undefined {
  const v = clean(value ?? '');
  if (!v || /^(updating|n\/a|unknown|-)$/i.test(v)) return undefined;
  return /^on-?going$/i.test(v) ? 'Ongoing' : v;
}

/** What a title's page says about it: heading → words. */
function factsIn(root: HTMLElement): Map<string, string> {
  const out = new Map<string, string>();
  for (const item of root.querySelectorAll('.post-content_item')) {
    const heading = clean(item.querySelector('.summary-heading')?.text ?? '').toLowerCase().replace(/\(s\)$/, '');
    if (heading && !out.has(heading)) out.set(heading, clean(item.querySelector('.summary-content')?.text ?? ''));
  }
  return out;
}

export function parseTitle(html: string, url: string, source: SourceId): TitleDetails {
  const root = parse(html);
  const base = new URL(url).origin;
  const facts = factsIn(root);
  return {
    source,
    url,
    name: headingText(root.querySelector('.post-title h1, .post-title h3, .post-title')),
    cover: imageOf(root.querySelector('.summary_image img'), base),
    genres: genresIn(root, '.genres-content a'),
    description: clean(root.querySelector('.summary__content, .description-summary')?.text ?? ''),
    author: said(root.querySelector('.author-content')?.text),
    status: said(facts.get('status')),
    type: said(facts.get('type')),
  };
}

/** The chapter list, newest first (the order the site gives). */
export function parseChapters(html: string, base: string): ChapterRef[] {
  const root = parse(html);
  const out: ChapterRef[] = [];
  for (const li of root.querySelectorAll('li.wp-manga-chapter')) {
    const a = li.querySelector('a');
    const href = a?.getAttribute('href')?.trim();
    // Locked chapters link to "#" (Niji): there's nothing to read there.
    const url = href && href !== '#' ? absolute(href, base) : null;
    if (!a || !url) continue;
    const date = clean(li.querySelector('.chapter-release-date')?.text ?? '');
    out.push({ url, name: clean(a.text), date: date || null });
  }
  return out;
}

/** How many pages a site's chapter list is split into (MangaGG shows about 24 chapters a page). */
export function chapterPageCount(html: string): number {
  const pages = parse(html)
    .querySelectorAll('.pagination a[data-page]')
    .map((a) => Number(a.getAttribute('data-page')))
    .filter((n) => Number.isFinite(n));
  return Math.max(1, ...pages);
}

/** The title's number on older Madara sites, used to ask admin-ajax for its chapters. */
export function mangaPostId(html: string): string | null {
  const root = parse(html);
  return root.querySelector('#manga-chapters-holder')?.getAttribute('data-id') ?? root.querySelector('.rating-post-id')?.getAttribute('value') ?? null;
}

/** The chapter's page images, in reading order. */
export function parseChapterImages(html: string, base: string): string[] {
  // Page-by-page chapters show one picture and keep the whole list in a script (Detective Conan AR).
  const preloaded = /chapter_preloaded_images\s*=\s*(\[[\s\S]*?\])/.exec(html);
  if (preloaded) {
    try {
      const list = (JSON.parse(preloaded[1]) as unknown[]).filter((u): u is string => typeof u === 'string');
      const urls = list.map((u) => absolute(u, base)).filter((u): u is string => !!u);
      if (urls.length) return [...new Set(urls)];
    } catch {
      // fall back to the page's own pictures
    }
  }
  const root = parse(html);
  return root
    .querySelectorAll('.reading-content img.wp-manga-chapter-img, .reading-content img')
    .map((img) => imageOf(img, base))
    .filter((u, i, all): u is string => !!u && all.indexOf(u) === i);
}
