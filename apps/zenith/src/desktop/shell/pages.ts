import type { Status } from '@zenith/api/lib/types';
import { SHELVES, type Shelf } from '../../read/store/libraryModel.ts';
import type { DeskIcon } from '../parts/icons.ts';

// The sidebar's pages and their addresses. Pure, so tests run it.

export type PageId = 'tonight' | 'calendar' | 'discover' | 'stats' | `watch:${Status}` | `read:${Shelf}`;

export interface Page {
  id: PageId;
  group: 'top' | 'watch' | 'read';
  label: string;
  icon: DeskIcon;
  href: string;
}

const WATCH: [Status, string, DeskIcon][] = [
  ['watching', 'Watching', 'play'],
  ['waiting', 'Up to date', 'circle-check'],
  ['plan_to_watch', 'Plan to watch', 'bookmark'],
  ['completed', 'Completed', 'check'],
  ['paused', 'Paused', 'pause'],
  ['dropped', 'Dropped', 'x'],
];
const READ_ICONS: Record<Shelf, DeskIcon> = { reading: 'book-open', planned: 'bookmark', onhold: 'pause', completed: 'check', dropped: 'x' };

export const PAGES: Page[] = [
  { id: 'tonight', group: 'top', label: 'Tonight', icon: 'house', href: '/' },
  { id: 'calendar', group: 'top', label: 'Calendar', icon: 'calendar', href: '/upcoming' },
  // On the desktop the phone's Search tab is Discover (a page has to be a tab to keep its place).
  { id: 'discover', group: 'top', label: 'Discover', icon: 'compass', href: '/find' },
  { id: 'stats', group: 'top', label: 'Stats', icon: 'chart-no-axes-column', href: '/profile' },
  ...WATCH.map(([status, label, icon]): Page => ({ id: `watch:${status}`, group: 'watch', label, icon, href: `/library?shelf=${status}` })),
  ...SHELVES.map((s): Page => ({ id: `read:${s.id}`, group: 'read', label: s.label, icon: READ_ICONS[s.id], href: `/read?shelf=${s.id}` })),
];

const has = (id: string): id is PageId => PAGES.some((p) => p.id === id);

/** The sidebar page an address belongs to; null when it's on top of the pages (a title). */
export function activePage(pathname: string, params: Record<string, unknown>): PageId | null {
  switch (pathname) {
    case '/':
      return 'tonight';
    case '/upcoming':
      return 'calendar';
    case '/find':
    case '/browse':
    case '/manga/search':
      return 'discover';
    case '/profile':
      return 'stats';
    case '/watch':
    case '/library':
      return has(`watch:${params.shelf}`) ? (`watch:${params.shelf}` as PageId) : 'watch:watching';
    case '/read':
      return has(`read:${params.shelf}`) ? (`read:${params.shelf}` as PageId) : 'read:reading';
    default:
      return null;
  }
}

const TABS = ['/', '/upcoming', '/find', '/profile', '/watch', '/library', '/read'];
/** Opened on top of the sidebar's pages. */
export const isOver = (pathname: string) => !TABS.includes(pathname);

const DIALOGS = ['settings', 'auth', 'status', 'sort', 'trakt', 'search'];
/** A small task over the page: not somewhere Back goes to. */
export const isDialog = (pathname: string) => DIALOGS.includes(pathname.split('/')[1]);

/** The page on screen, with or without a dialog over it. `last`: the last page's address. */
export function pageUnder(pathname: string, params: Record<string, unknown>, last: string | undefined): { pathname: string; params: Record<string, unknown> } {
  if (!isDialog(pathname)) return { pathname, params };
  const [path, query] = (last ?? '/').split('?');
  return { pathname: path, params: Object.fromEntries(new URLSearchParams(query)) };
}

/** Watching takes the whole width: the sidebar makes way for the rail. */
export const isWide = (pathname: string) => pathname.startsWith('/play/');

/** The reader has the whole window, with a title bar of its own. */
export const isBare = (pathname: string) => pathname.startsWith('/manga/chapter/');

/** On the desktop this address only leads to another one. */
export const isPassing = (pathname: string) => ['/watch', '/browse', '/manga/search'].includes(pathname) || pathname.startsWith('/manga/browse/') || pathname.startsWith('/season/') || pathname.startsWith('/episode/');

/** The full address, so it can be opened again: a site's own address inside it stays encoded. */
export function hrefOf(segments: string[], params: Record<string, unknown>): string {
  const inPath: string[] = [];
  const path = segments
    .filter((s) => !s.startsWith('('))
    .map((s) => {
      if (!s.startsWith('[')) return s;
      const name = s.slice(1, -1);
      inPath.push(name);
      return encodeURIComponent(String(params[name] ?? ''));
    })
    .join('/');
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (typeof v === 'string' && !inPath.includes(k) && !k.startsWith('__')) query.set(k, v);
  const q = query.toString();
  return `/${path}${q ? `?${q}` : ''}`;
}

export function watchCounts(items: { status: Status }[]): Record<Status, number> {
  const counts = Object.fromEntries(WATCH.map(([s]) => [s, 0])) as Record<Status, number>;
  for (const i of items) counts[i.status] += 1;
  return counts;
}
