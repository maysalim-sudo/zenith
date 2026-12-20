import { genreKey, isBlocked } from './safety.ts';
import { ADULT_GENRES, DEFAULT_SOURCES, type Site } from './sites.ts';
import type { SourceId, TitleRef } from './types.ts';

// What Search can ask the sites for, and how it becomes each site's search address.
// Pure, so tests pin it.

/** "auto" is Relevance when words are typed, Trending when browsing without typing. */
export type Sort = 'auto' | 'relevance' | 'latest' | 'trending' | 'rating' | 'alphabet' | 'new';
export type Status = 'any' | 'ongoing' | 'completed';

export interface Query {
  text: string;
  genres: string[];
  /** Manga, Manhwa, Manhua: genres on these sites, chosen apart from the rest. */
  types: string[];
  status: Status;
  sort: Sort;
  sites: SourceId[];
}

export interface Genre {
  slug: string;
  name: string;
}

export const TYPES = ['Manga', 'Manhwa', 'Manhua'];
export const SORTS: { id: Sort; label: string }[] = [
  { id: 'auto', label: 'Best match' },
  { id: 'latest', label: 'Latest update' },
  { id: 'trending', label: 'Trending' },
  { id: 'rating', label: 'Rating' },
  { id: 'alphabet', label: 'A–Z' },
  { id: 'new', label: 'New' },
];
export const STATUSES: { id: Status; label: string }[] = [
  { id: 'any', label: 'Any' },
  { id: 'ongoing', label: 'Ongoing' },
  { id: 'completed', label: 'Completed' },
];

export const DEFAULT_QUERY: Query = { text: '', genres: [], types: [], status: 'any', sort: 'auto', sites: DEFAULT_SOURCES };

const ORDER: Record<Exclude<Sort, 'auto'>, string> = {
  relevance: '',
  latest: 'latest',
  trending: 'trending',
  rating: 'rating',
  alphabet: 'alphabet',
  new: 'new-manga',
};
const STATUS: Record<Status, string | null> = { any: null, ongoing: 'on-going', completed: 'end' };

/** Is anything chosen beyond the words? `mine` are the sites switched on in Settings. */
export function isFiltered(q: Query, mine: SourceId[]): boolean {
  const sameSites = q.sites.length === mine.length && mine.every((s) => q.sites.includes(s));
  return q.genres.length > 0 || q.types.length > 0 || q.status !== 'any' || q.sort !== 'auto' || !sameSites;
}

/**
 * The site's search address for this query and page, or null when the site doesn't have one of
 * the chosen genres (so it can't have a match).
 */
export function searchUrl(site: Site, q: Query, genres: Genre[], page: number): string | null {
  const wanted = [...q.types, ...q.genres];
  const slugsPer = wanted.map((name) => genres.filter((g) => genreKey(g.name) === genreKey(name)).map((g) => g.slug));
  if (slugsPer.some((s) => s.length === 0)) return null;
  const params = new URLSearchParams();
  params.set('s', q.text.trim());
  params.set('post_type', 'wp-manga');
  for (const slug of slugsPer.flat()) params.append('genre[]', slug);
  // With one name per genre the site can require them all; otherwise it returns any and the app filters.
  if (wanted.length) params.set('op', slugsPer.every((s) => s.length === 1) ? '1' : '');
  const status = STATUS[q.status];
  if (status) params.append('status[]', status);
  const sort = q.sort === 'auto' ? (q.text.trim() ? 'relevance' : 'trending') : q.sort;
  params.set('m_orderby', site.sortFix?.[sort] ?? ORDER[sort]);
  return `${site.base}/${page > 1 ? `page/${page}/` : ''}?${params.toString()}`;
}

/** Every chosen genre is on the title. A title shown without genres is trusted to the site's filter. */
export function matchesGenres(t: TitleRef, wanted: string[]): boolean {
  if (!t.genres.length) return true;
  const have = t.genres.map(genreKey);
  return wanted.every((w) => have.includes(genreKey(w)));
}

/**
 * The genres to offer, from each site's list: ones at least two sites agree on (their own typos
 * drop out), in their usual spelling, A–Z, no types, adult ones only with the switch on, never
 * blocked ones. With a single site loaded, all of its genres.
 */
export function filterGenreNames(perSite: string[][], adultOn: boolean): string[] {
  const types = TYPES.map(genreKey);
  const adult = ADULT_GENRES.map(genreKey);
  const sites = new Map<string, number>();
  const spelling = new Map<string, string>();
  const plain = (n: string) => n !== n.toUpperCase() && n !== n.toLowerCase();
  for (const names of perSite) {
    const keys = new Set<string>();
    for (const raw of names) {
      const n = raw.trim();
      const k = genreKey(n);
      if (!k) continue;
      keys.add(k);
      const was = spelling.get(k);
      if (!was || (!plain(was) && plain(n))) spelling.set(k, n);
    }
    for (const k of keys) sites.set(k, (sites.get(k) ?? 0) + 1);
  }
  const need = perSite.filter((l) => l.length).length > 1 ? 2 : 1;
  return [...spelling]
    .filter(([k, n]) => (sites.get(k) ?? 0) >= need && !types.includes(k) && !isBlocked([n]) && (adultOn || !adult.includes(k)))
    .map(([, n]) => n)
    .sort((a, b) => a.localeCompare(b));
}
