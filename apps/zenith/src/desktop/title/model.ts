import type { LibraryItem, MediaType, MovieDetails, TvDetails, UpNextEntry } from '@zenith/api/lib/types';
import { STATUS_LABEL } from '@zenith/api/lib/format';
import { clock } from '../library/view.ts';
import { HAS, titleMenu, withoutKeys, type MenuItem } from '../menu/items.ts';

// What a title's page says and what its menus hold. Pure, so tests run it.

type Details = TvDetails | MovieDetails;

const SHOW_STATUS: Record<string, string> = { 'Returning Series': 'Returning', Canceled: 'Cancelled', 'In Production': 'In production', Pilot: 'Pilot only' };
const standing = (d: Details) => (d.status ? (SHOW_STATUS[d.status] ?? d.status) : null);

export function titleFacts(d: Details): string {
  const tv = d.mediaType === 'tv' ? (d as TvDetails) : null;
  return [d.year, d.genres.slice(0, 2).join(', '), tv ? tv.networks[0] : d.runtime ? clock(d.runtime) : null, tv && standing(tv)].filter(Boolean).join(' · ');
}

/** Returning says so when nothing has a date. */
export function showStatus(show: TvDetails): string | null {
  const s = standing(show);
  return s === 'Returning' && !show.nextToAir?.airDate ? 'Returning, no date yet' : s;
}

/** A tab is its words (14 px, bold) and 12 px on both sides, 2 px apart. */
const LETTER = 7.7;
const tabWidth = (name: string) => name.length * LETTER + 26;
/** Whether every season's tab fits beside each other; if not, one button opens them as a menu. */
export const tabsFit = (names: string[], width: number) => names.reduce((w, n) => w + tabWidth(n), 0) <= width;

/** The first episode a season shows: three before your next one, or everything if little is above. */
export function firstShown(next: number | null, asked: number | null): number {
  const from = Math.min(...[next, asked].filter((n) => n !== null)) - 3;
  return Number.isFinite(from) && from > 3 ? from : 1;
}

/** The column with cast and details; null: it goes under the episodes. */
export const asideWidth = (pane: number): number | null => (pane >= 1100 ? 316 : pane >= 960 ? 268 : null);

export function episodeMenu(code: string, o: { aired: boolean; tickable: boolean; watched: boolean }): MenuItem[] {
  return [
    ...(o.aired ? [{ id: 'play', label: `Play ${code}`, icon: 'play' as const }] : []),
    { id: 'open', label: 'About this episode', icon: 'rectangle-horizontal' },
    ...(o.tickable ? [{ id: 'tick', label: o.watched ? `Unmark from ${code}` : `Mark watched up to ${code}`, icon: 'check' as const, line: true }] : []),
  ];
}

/** The page's … button. `started`: you stopped somewhere in what Play plays. */
export function pageMenu(o: { item: LibraryItem | null; next: UpNextEntry | undefined; started: boolean }): MenuItem[] {
  const start: MenuItem[] = o.started ? [{ id: 'start', label: 'Play from the beginning', icon: 'rotate-cw' }] : [];
  const rest: MenuItem[] = o.item
    ? withoutKeys(titleMenu([o.item], o.next, HAS)).filter((i) => !['play', 'open', 'tonight'].includes(i.id))
    : [...(HAS.window ? [{ id: 'window', label: 'Open in a new window', icon: 'external-link' as const }] : []), { id: 'copy', label: 'Copy link', icon: 'share-2' }];
  return start.length ? [...start, ...rest.map((i, n) => (n === 0 ? { ...i, line: true } : i))] : rest.map((i, n) => (n === 0 ? { ...i, line: undefined } : i));
}

/** Not in the library yet: which shelf it goes to. */
export const addMenu = (type: MediaType): MenuItem[] =>
  type === 'movie'
    ? [
        { id: 'add:plan_to_watch', label: STATUS_LABEL.plan_to_watch },
        { id: 'add:completed', label: 'Watched' },
      ]
    : (['watching', 'plan_to_watch', 'completed'] as const).map((s) => ({ id: `add:${s}`, label: STATUS_LABEL[s] }));
