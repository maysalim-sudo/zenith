// What Search can narrow by, and how it applies it. Pure, so tests run it.

export type SearchKind = 'all' | 'tv' | 'movie' | 'anime' | 'manga';
export type SearchSort = 'best' | 'popular' | 'rating' | 'newest';

export interface SearchFilters {
  genre: GenreKey | null;
  country: string | null;
  language: string | null;
  year: number | null;
  rating: number | null;
  status: 'airing' | 'ended' | null;
  sort: SearchSort;
}

export const NO_FILTERS: SearchFilters = { genre: null, country: null, language: null, year: null, rating: null, status: null, sort: 'best' };

/** One genre name for both kinds; TMDB numbers them differently (null: films or shows only). */
export const SEARCH_GENRES = {
  drama: { label: 'Drama', tv: 18, movie: 18 },
  comedy: { label: 'Comedy', tv: 35, movie: 35 },
  action: { label: 'Action', tv: 10759, movie: 28 },
  crime: { label: 'Crime', tv: 80, movie: 80 },
  mystery: { label: 'Mystery', tv: 9648, movie: 9648 },
  scifi: { label: 'Sci-Fi & Fantasy', tv: 10765, movie: 878 },
  animation: { label: 'Animation', tv: 16, movie: 16 },
  family: { label: 'Family', tv: 10751, movie: 10751 },
  horror: { label: 'Horror', tv: null, movie: 27 },
  romance: { label: 'Romance', tv: null, movie: 10749 },
  documentary: { label: 'Documentary', tv: 99, movie: 99 },
} as const;
export type GenreKey = keyof typeof SEARCH_GENRES;

export const LANGUAGES: { code: string; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'ar', label: 'Arabic' },
  { code: 'fr', label: 'French' },
  { code: 'ja', label: 'Japanese' },
  { code: 'ko', label: 'Korean' },
  { code: 'zh', label: 'Chinese' },
  { code: 'tr', label: 'Turkish' },
  { code: 'es', label: 'Spanish' },
  { code: 'hi', label: 'Hindi' },
];

/** Tiles shown before anything is typed. */
export const CATEGORIES: { id: string; label: string; kind: SearchKind; filters: Partial<SearchFilters> }[] = [
  { id: 'anime', label: 'Anime', kind: 'anime', filters: {} },
  { id: 'kdrama', label: 'K-drama', kind: 'tv', filters: { language: 'ko', genre: 'drama' } },
  { id: 'arabic', label: 'Arabic', kind: 'all', filters: { language: 'ar' } },
  { id: 'turkish', label: 'Turkish', kind: 'tv', filters: { language: 'tr' } },
  { id: 'docs', label: 'Documentaries', kind: 'all', filters: { genre: 'documentary' } },
  { id: 'family', label: 'Family', kind: 'all', filters: { genre: 'family' } },
  { id: 'crime', label: 'Crime', kind: 'all', filters: { genre: 'crime' } },
  { id: 'scifi', label: 'Sci-Fi', kind: 'all', filters: { genre: 'scifi' } },
];

export const activeCount = (f: SearchFilters) => [f.genre, f.country, f.language, f.year, f.rating, f.status].filter((v) => v !== null).length;

interface Result {
  mediaType: 'tv' | 'movie';
  year: number | null;
  rating: number | null;
  isAnime?: boolean;
  genreIds?: number[];
  language?: string | null;
}

/**
 * Narrows typed-search results (the catalog can't filter those itself). A field
 * the server didn't send never hides a result. Country and status aren't in
 * results at all, so they only apply while browsing.
 */
export function narrow<T extends Result>(results: T[], kind: SearchKind, f: SearchFilters): T[] {
  return results.filter((r) => {
    if (kind === 'anime' && !r.isAnime) return false;
    if ((kind === 'tv' || kind === 'movie') && r.mediaType !== kind) return false;
    if (f.year && r.year !== f.year) return false;
    if (f.rating && (r.rating ?? 0) < f.rating) return false;
    if (f.language && r.language && r.language !== f.language) return false;
    if (f.genre && r.genreIds) {
      const id = SEARCH_GENRES[f.genre][r.mediaType];
      if (id === null || !r.genreIds.includes(id)) return false;
    }
    return true;
  });
}

export function sortResults<T extends Result>(results: T[], sort: SearchSort): T[] {
  if (sort === 'rating') return [...results].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  if (sort === 'newest') return [...results].sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  return results;
}

/** Which catalog kinds to browse for a tab ("All" is both). */
export function browseTypes(kind: SearchKind, f: SearchFilters): ('tv' | 'movie')[] {
  const all: ('tv' | 'movie')[] = kind === 'movie' ? ['movie'] : kind === 'tv' || kind === 'anime' ? ['tv'] : ['tv', 'movie'];
  return all.filter((t) => (!f.genre || SEARCH_GENRES[f.genre][t] !== null) && (!f.status || t === 'tv'));
}

export function browseUrl(type: 'tv' | 'movie', kind: SearchKind, f: SearchFilters, page: number): string {
  const q = [`type=${type}`, `sort=${f.sort === 'rating' ? 'top' : f.sort === 'newest' ? 'new' : 'popular'}`, `page=${page}`];
  const genre = kind === 'anime' ? 16 : f.genre ? SEARCH_GENRES[f.genre][type] : null;
  const country = kind === 'anime' ? 'JP' : f.country;
  if (genre) q.push(`genre=${genre}`);
  if (country) q.push(`country=${country}`);
  if (f.language) q.push(`language=${f.language}`);
  if (f.year) q.push(`year=${f.year}`);
  if (f.rating) q.push(`rating=${f.rating}`);
  if (f.status && type === 'tv') q.push(`status=${f.status}`);
  return `/catalog/browse?${q.join('&')}`;
}

export const MAX_RECENT = 8;

/** The newest search first, each once (whatever its capitals). */
export function addRecent(list: string[], text: string): string[] {
  const t = text.trim();
  if (t.length < 2) return list;
  return [t, ...list.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, MAX_RECENT);
}
