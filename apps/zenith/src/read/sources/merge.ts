import { isAdult } from './safety.ts';
import { siteOf, type Site } from './sites.ts';
import type { SourceId, TitleRef } from './types.ts';

// One card per manhwa: each site's results are merged by name as they arrive.
// Pure, so tests pin it.

export interface CardSite {
  source: SourceId;
  title: TitleRef;
}

export interface Card {
  key: string;
  name: string;
  /** The site whose cover is shown. */
  cover: { source: SourceId; uri: string } | null;
  sites: CardSite[];
  langs: Site['lang'][];
  adult: boolean;
  /** When the card first appeared, for a stable order. */
  order: number;
}

/** A name with case, punctuation and bracketed tags like "(Official)" or "[Uncensored]" taken out. */
export function normalizeTitle(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKC')
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/['’`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function pickCover(sites: CardSite[]): Card['cover'] {
  const withCover = sites.filter((s) => s.title.cover);
  // Prefer a site whose pictures the viewer loads directly; others are fetched by the app.
  const best = withCover.find((s) => !siteOf(s.source).imagesViaApp) ?? withCover[0];
  return best ? { source: best.source, uri: best.title.cover! } : null;
}

function describe(card: Omit<Card, 'cover' | 'langs' | 'adult'>): Card {
  const langs = [...new Set(card.sites.map((s) => siteOf(s.source).lang))];
  const adult = card.sites.some((s) => siteOf(s.source).adult || isAdult(s.title.genres, s.source));
  return { ...card, cover: pickCover(card.sites), langs, adult };
}

/** The cards with one site's results added: matching names join a card, the rest become new cards. */
export function mergeResults(cards: Card[], results: TitleRef[]): Card[] {
  const out = [...cards];
  const index = new Map(out.map((c, i) => [c.key, i]));
  let next = out.reduce((m, c) => Math.max(m, c.order + 1), 0);
  for (const r of results) {
    const key = normalizeTitle(r.name) || r.url;
    const at = index.get(key);
    if (at === undefined) {
      index.set(key, out.length);
      out.push(describe({ key, name: r.name, sites: [{ source: r.source, title: r }], order: next++ }));
      continue;
    }
    const card = out[at];
    if (card.sites.some((s) => s.source === r.source)) continue;
    out[at] = describe({ key, name: card.name, sites: [...card.sites, { source: r.source, title: r }], order: card.order });
  }
  return out;
}

/** Cards on more sites first (usually the popular ones), then in the order they appeared. */
export function sortCards(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => b.sites.length - a.sites.length || a.order - b.order);
}
