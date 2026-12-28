import type { ListName } from '@zenith/api/data/catalog';
import type { CatalogItem, Status } from '@zenith/api/lib/types';
import { plural, STATUS_LABEL } from '@zenith/api/lib/format';
import { LANGUAGES, SEARCH_GENRES, type SearchFilters } from '../../lib/searchFilters.ts';
import { DEFAULT_QUERY, SORTS as MANGA_SORTS, STATUSES, TYPES, type Query } from '../../read/sources/filters.ts';
import { isBlocked } from '../../read/sources/safety.ts';
import { siteOf } from '../../read/sources/sites.ts';
import type { SourceId } from '../../read/sources/types.ts';
import { SHELVES, type Shelf } from '../../read/store/libraryModel.ts';
import { browseLabel, COUNTRIES, GENRES, needsAdult, PRESETS, presetsFor, sameFilter, TAGS, type BrowseFilter, type BrowseTag, type BrowseType } from '../../watch/lib/browse.ts';
import type { Settings } from '../../watch/store/settingsModel.ts';
import type { MenuItem } from '../menu/items.ts';
import { addMenu } from '../title/model.ts';

// What Discover shows, and how that is written in the address, so Back brings it back.
// Pure, so tests run it; DiscoverScreen.tsx draws it.

/** `all` is only for typed words: shows and films together. */
export type Kind = 'all' | 'tv' | 'movie' | 'manga';
export type Sort = Exclude<SearchFilters['sort'], 'best'>;

/** Search's filters, with TMDB's own genre number: Discover offers every genre a kind has. */
export interface Filters extends Omit<SearchFilters, 'genre' | 'sort'> {
  genre: number | null;
  /** `popular` is best match while words are typed. */
  sort: Sort;
}

export interface DiscoverView {
  kind: Kind;
  words: string;
  filters: Filters;
  tag: BrowseTag | null;
}

export const NO_FILTERS: Filters = { genre: null, country: null, language: null, year: null, rating: null, status: null, sort: 'popular' };
export const HOME: DiscoverView = { kind: 'tv', words: '', filters: NO_FILTERS, tag: null };

const chosen = (v: DiscoverView) => v.tag !== null || (Object.keys(NO_FILTERS) as (keyof Filters)[]).some((k) => v.filters[k] !== NO_FILTERS[k]);

export function mode(v: DiscoverView): 'home' | 'filtered' | 'words' {
  if (v.words.trim()) return 'words';
  return chosen(v) ? 'filtered' : 'home';
}

export const changed = (v: DiscoverView) => mode(v) !== 'home';

/** Shows and films together only make sense for typed words. */
export const pageOf = (v: DiscoverView): DiscoverView => (v.kind === 'all' && !v.words.trim() ? withKind(v, 'tv') : v);

/** Nothing adult while adult titles are off, whatever the address says. */
export const allowed = (v: DiscoverView, adult: boolean): DiscoverView => (!adult && v.tag && needsAdult({ type: 'tv', country: null, genre: null, sort: 'popular', tag: v.tag }) ? { ...v, tag: null } : v);
export const quickPicks = presetsFor;

/** The same genre's number for the other kind; TMDB numbers some of them twice. Null: it has none. */
function sameGenre(id: number, type: BrowseType): number | null {
  const pair = Object.values(SEARCH_GENRES).find((g) => g.tv === id || g.movie === id);
  if (pair) return pair[type];
  return GENRES[type].some((g) => g.id === id) ? id : null;
}

export function withKind(v: DiscoverView, kind: Kind): DiscoverView {
  if (kind === 'manga' || kind === 'all' || kind === v.kind) return { ...v, kind };
  const { genre, status } = v.filters;
  return { ...v, kind, filters: { ...v.filters, genre: genre && sameGenre(genre, kind), status: kind === 'tv' ? status : null } };
}

const byLabel = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label);
/** A to Z; for shows and films together, the ones Search knows in both. */
export function genresOf(kind: Kind): { id: number; label: string }[] {
  if (kind === 'tv' || kind === 'movie') return [...GENRES[kind]].sort(byLabel);
  return Object.values(SEARCH_GENRES).map((g) => ({ id: (g.tv ?? g.movie) as number, label: g.label as string })).sort(byLabel);
}

const PIN_SORT = { popular: 'popular', rating: 'top', newest: 'new' } as const;
const FROM_PIN = { popular: 'popular', top: 'rating', new: 'newest' } as const;

/** What a pinned row can hold of this: null when there's more to it than that. */
export function toPin(v: DiscoverView): BrowseFilter | null {
  const { genre, country, language, year, rating, status, sort } = v.filters;
  if (v.words.trim() || (v.kind !== 'tv' && v.kind !== 'movie') || language || year || rating || status) return null;
  const pin: BrowseFilter = { type: v.kind, country, genre, sort: PIN_SORT[sort] };
  return v.tag ? { ...pin, tag: v.tag } : pin;
}

export const fromPin = (f: BrowseFilter): DiscoverView => ({ kind: f.type, words: '', tag: f.tag ?? null, filters: { ...NO_FILTERS, country: f.country, genre: f.genre, sort: FROM_PIN[f.sort] } });

// ---- The address

type Params = Record<string, unknown>;
const words = (p: Params) => (typeof p.q === 'string' ? p.q : '');
const oneOf = <T extends string>(v: unknown, all: readonly T[]): T | null => (all.includes(v as T) ? (v as T) : null);
const whole = (v: unknown, min: number, max: number) => {
  const n = typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : NaN;
  return n >= min && n <= max ? n : null;
};
const href = (q: [string, string | number | null][]) => {
  const p = new URLSearchParams();
  for (const [k, v] of q) if (v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `/find?${s}` : '/find';
};

export function toHref(v: DiscoverView): string {
  const { sort, ...rest } = v.filters;
  return href([['kind', v.kind === 'tv' ? null : v.kind], ['q', v.words], ...(Object.entries(rest) as [string, string | number | null][]), ['tag', v.tag], ['sort', sort === 'popular' ? null : sort]]);
}

export function readView(p: Params): DiscoverView {
  const kind = oneOf(p.kind, ['all', 'tv', 'movie', 'manga'] as const) ?? 'tv';
  const genre = whole(p.genre, 1, 99999);
  return {
    kind,
    words: words(p),
    tag: oneOf(p.tag, TAGS.map((t) => t.key)),
    filters: {
      genre: genresOf(kind).some((g) => g.id === genre) ? genre : null,
      country: oneOf(p.country, COUNTRIES.map((c) => c.code)),
      language: oneOf(p.language, LANGUAGES.map((l) => l.code)),
      year: whole(p.year, 1900, 2100),
      rating: whole(p.rating, 1, 9),
      status: oneOf(p.status, ['airing', 'ended'] as const),
      sort: oneOf(p.sort, ['popular', 'rating', 'newest'] as const) ?? 'popular',
    },
  };
}

const LIST = '|';
/** `mine`: the sources switched on in Settings; asking all of them needs no saying. */
export const mangaHref = (q: Query, mine: SourceId[]): string =>
  href([
    ['kind', 'manga'],
    ['q', q.text],
    ['types', q.types.join(LIST)],
    ['genres', q.genres.join(LIST)],
    ['status', q.status === 'any' ? null : q.status],
    ['sites', mine.every((s) => q.sites.includes(s)) ? null : q.sites.join(',')],
    ['sort', q.sort === 'auto' ? null : q.sort],
  ]);

export function readManga(p: Params, mine: SourceId[]): Query {
  const list = (v: unknown, by: string) => (typeof v === 'string' ? v.split(by).filter(Boolean) : []);
  const sites = mine.filter((s) => list(p.sites, ',').includes(s));
  return {
    text: words(p),
    types: list(p.types, LIST).filter((t) => TYPES.includes(t)),
    genres: list(p.genres, LIST).filter((g) => !isBlocked([g])),
    status: oneOf(p.status, STATUSES.map((s) => s.id)) ?? DEFAULT_QUERY.status,
    sort: oneOf(p.sort, MANGA_SORTS.map((s) => s.id)) ?? DEFAULT_QUERY.sort,
    sites: sites.length ? sites : mine,
  };
}

// ---- The list

/** A page of the catalogue for these filters. */
export function discoverUrl(v: DiscoverView, page: number, adult: boolean): string {
  const f = v.filters;
  const q: [string, string | number | null][] = [
    ['type', v.kind === 'movie' ? 'movie' : 'tv'],
    ['sort', PIN_SORT[f.sort]],
    ['page', page],
    ['genre', f.genre],
    ['country', f.country],
    ['language', f.language],
    ['year', f.year],
    ['rating', f.rating],
    ['status', v.kind === 'movie' ? null : f.status],
    ['tag', v.tag],
    ['adult', adult ? 1 : null],
  ];
  return `/catalog/browse?${q.filter(([, x]) => x !== null).map(([k, x]) => `${k}=${x}`).join('&')}`;
}

/** The catalogue can't filter typed words, so the results are narrowed here. What it didn't say hides nothing. */
export function narrowed<R extends Pick<CatalogItem, 'mediaType' | 'year' | 'rating' | 'genreIds' | 'language'>>(results: R[], v: DiscoverView): R[] {
  const f = v.filters;
  const list = results.filter((r) => {
    if (v.kind !== 'all' && r.mediaType !== v.kind) return false;
    if (f.year && r.year !== f.year) return false;
    if (f.rating && (r.rating ?? 0) < f.rating) return false;
    if (f.language && r.language && r.language !== f.language) return false;
    if (!f.genre || !r.genreIds) return true;
    const id = sameGenre(f.genre, r.mediaType);
    return id !== null && r.genreIds.includes(id);
  });
  if (f.sort === 'rating') return list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  if (f.sort === 'newest') return list.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
  return list;
}

/** What the list under it is: "Top rated Korean horror movies from 2024". */
export function heading(v: DiscoverView): string {
  if (v.words.trim()) return `Results for “${v.words.trim()}”`;
  const pin = toPin(v);
  const preset = pin && PRESETS.find((p) => sameFilter(p.filter, pin));
  if (preset) return preset.label;
  const { filters: f, tag } = v;
  const what = [
    { popular: 'Popular', rating: 'Top rated', newest: 'New' }[f.sort],
    COUNTRIES.find((c) => c.code === f.country)?.adj,
    genresOf(v.kind).find((g) => g.id === f.genre)?.label.toLowerCase(),
    TAGS.find((t) => t.key === tag)?.label.toLowerCase(),
    v.kind === 'movie' ? 'movies' : 'shows',
    f.year && `from ${f.year}`,
    f.status && (f.status === 'ended' ? 'that have ended' : 'still going'),
  ];
  const more = [f.rating && `rated ${f.rating} or more`, f.language && `in ${LANGUAGES.find((l) => l.code === f.language)?.label}`];
  return [what.filter(Boolean).join(' '), ...more.filter(Boolean)].join(', ');
}

// ---- The rows on home

export type HomeRow = { id: 'picks' } | { id: string; label: string; list: ListName } | { id: string; label: string; filter: BrowseFilter };

const LISTS: Record<BrowseType, Record<string, { label: string; list: ListName }>> = {
  tv: { trending: { label: 'Trending', list: 'trending-tv' }, airing: { label: 'New episodes today', list: 'airing-today' }, anime: { label: 'Anime', list: 'anime' } },
  movie: { trending: { label: 'Trending', list: 'trending-movies' } },
};

/**
 * The rows chosen in Settings, in that order. Left out: where you stopped (Tonight has it), your
 * library (the sidebar has it), and popular shows and films (the long list under the rows).
 */
export function rowsFor(home: Pick<Settings['home'], 'rows' | 'hidden' | 'pinned'>, kind: BrowseType, adult: boolean): HomeRow[] {
  return home.rows.flatMap((id): HomeRow[] => {
    if (home.hidden.includes(id)) return [];
    if (id === 'picks') return [{ id }];
    if (LISTS[kind][id]) return [{ id, ...LISTS[kind][id] }];
    const pin = home.pinned.find((p) => `pin:${p.id}` === id);
    return pin && pin.filter.type === kind && (adult || !needsAdult(pin.filter)) ? [{ id, label: browseLabel(pin.filter), filter: pin.filter }] : [];
  });
}

// ---- A title

export const foundLine = (i: { year: number | null; rating: number | null }, status?: Status): string => [i.year, status ? STATUS_LABEL[status] : i.rating ? i.rating.toFixed(1) : null].filter(Boolean).join(' · ');

/** Right-click on a title that isn't in the library. */
export function foundMenu(i: Pick<CatalogItem, 'mediaType' | 'year'>, thisYear: number): MenuItem[] {
  const out = i.year !== null && i.year <= thisYear;
  const menu: (MenuItem | false)[] = [
    out && { id: 'play', label: 'Play', icon: 'play' },
    out && { id: 'tonight', label: 'Add to Tonight', icon: 'plus' },
    { id: 'open', label: 'Open', icon: 'rectangle-horizontal' },
    { id: 'window', label: 'Open in a new window', icon: 'external-link' },
    { id: 'add', label: 'Add to', icon: 'bookmark', sub: addMenu(i.mediaType), line: true },
    { id: 'copy', label: 'Copy link', icon: 'share-2', line: true },
  ];
  return menu.filter((m) => m !== false);
}

/** "Rating 7+", "2 genres": what a filter's button says, its name when nothing is chosen. */
export const chosenLabel = (name: string, list: string[]): string => (list.length === 0 ? name : list.length === 1 ? list[0] : plural(list.length, name.toLowerCase()));

/** Right-click on a manga in the results: `on` the sources that have it, on which shelf of yours. */
export function mangaMenu(on: { source: SourceId }[], shelf: Shelf | null): MenuItem[] {
  const menu: (MenuItem | false)[] = [
    on.length === 1 ? { id: 'open:0', label: 'Open', icon: 'rectangle-horizontal' } : { id: 'open', label: 'Open on', icon: 'rectangle-horizontal', sub: on.map((s, i) => ({ id: `open:${i}`, label: siteOf(s.source).name })) },
    { id: 'shelf', label: shelf ? 'Move to' : 'Add to', icon: 'bookmark', sub: SHELVES.map((s) => ({ id: `shelf:${s.id}`, label: s.label, checked: s.id === shelf })), line: true },
    { id: 'copy', label: 'Copy link', icon: 'share-2', line: true },
    shelf !== null && { id: 'remove', label: 'Remove from library', icon: 'trash-2', destructive: true },
  ];
  return menu.filter((m) => m !== false);
}
