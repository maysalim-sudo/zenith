import type { LibraryItem, Status, UpNextEntry } from '@zenith/api/lib/types';
import { plural, STATUS_LABEL } from '@zenith/api/lib/format';
import { canMark } from '../library/bulk.ts';
import { canPlan } from '../tonight/model.ts';
import { epName } from '../library/view.ts';
import type { DeskIcon } from '../parts/icons.ts';

// What the right-click menu says. Pure, so tests run it; Menu.tsx draws it.

export interface MenuItem {
  id: string;
  label: string;
  icon?: DeskIcon;
  /** The key that does the same, as written on the keyboard. */
  keys?: string;
  sub?: MenuItem[];
  checked?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  /** A line above it. */
  line?: boolean;
}

export const ROW = 30;
export const LINE = 9;
export const PAD = 6;
export const menuHeight = (items: MenuItem[]) => items.reduce((h, i) => h + ROW + (i.line ? LINE : 0), PAD * 2);

/** The next line that starts with this letter, round to the top again. */
export function jump(items: MenuItem[], at: number, letter: string): number {
  for (let n = 1; n <= items.length; n++) {
    const i = (at + n + items.length) % items.length;
    if (items[i].label.toLowerCase().startsWith(letter.toLowerCase())) return i;
  }
  return at;
}

const SHOW_SHELVES: Status[] = ['watching', 'plan_to_watch', 'paused', 'completed', 'dropped'];
const FILM_SHELVES: Status[] = ['plan_to_watch', 'completed', 'dropped'];
/** Up to date is worked out by the app: such a show is being watched. */
export const shelfOf = (i: LibraryItem): Status => (i.status === 'waiting' ? 'watching' : i.status);

export function moveMenu(items: LibraryItem[]): MenuItem[] {
  const films = items.filter((i) => i.mediaType === 'movie').length;
  return (films ? FILM_SHELVES : SHOW_SHELVES).map((s) => ({
    id: `move:${s}`,
    label: s === 'completed' && films === items.length ? 'Watched' : STATUS_LABEL[s],
    checked: items.every((i) => shelfOf(i) === s),
  }));
}

function ratingMenu(rating: number | null | undefined): MenuItem[] {
  const stars: MenuItem[] = [5, 4, 3, 2, 1].map((n) => ({ id: `rate:${n * 2}`, label: plural(n, 'star'), checked: rating === n * 2 }));
  return rating ? [...stars, { id: 'rate:none', label: 'No rating', line: true }] : stars;
}

/** For a menu opened where the shelf's keys don't work. */
export const withoutKeys = (items: MenuItem[]): MenuItem[] => items.map(({ keys: _, ...i }) => i);

/** What the desktop's own menus offer. */
export const HAS: { tonight?: boolean; window?: boolean } = { tonight: true, window: true };

/** `has`: what the app can do already. */
export function titleMenu(items: LibraryItem[], next: UpNextEntry | undefined, has: { tonight?: boolean; window?: boolean } = {}): MenuItem[] {
  const one = items.length === 1 ? items[0] : null;
  const menu: (MenuItem | false)[] = one
    ? [
        { id: 'play', label: next?.next?.aired ? `Play ${epName(next.next)}` : 'Play', icon: 'play', keys: 'Space' },
        !!has.tonight && canPlan(one) && { id: 'tonight', label: 'Add to Tonight', icon: 'plus', keys: 'T' },
        { id: 'open', label: 'Open', icon: 'rectangle-horizontal', keys: 'Enter' },
        !!has.window && { id: 'window', label: 'Open in a new window', icon: 'external-link', keys: 'Ctrl Enter' },
        one.isWatched && one.mediaType === 'movie'
          ? { id: 'unwatched', label: 'Mark not watched', icon: 'check', line: true }
          : canMark(one) && {
              id: 'watched',
              label: one.mediaType === 'movie' ? 'Mark watched' : next?.next?.aired ? `Mark ${epName(next.next)} watched` : 'Mark next episode watched',
              icon: 'check',
              keys: 'W',
              line: true,
            },
        { id: 'move', label: 'Move to', icon: 'bookmark', sub: moveMenu(items) },
        { id: 'rating', label: 'Your rating', icon: 'star', sub: ratingMenu(one.rating) },
        { id: 'copy', label: 'Copy link', icon: 'share-2', keys: 'Ctrl C', line: true },
        { id: 'remove', label: 'Remove from library', icon: 'trash-2', keys: 'Del', destructive: true },
      ]
    : [
        !!has.tonight && { id: 'tonight', label: `Add ${items.length} to Tonight`, icon: 'plus', keys: 'T', disabled: !items.some(canPlan) },
        { id: 'watched', label: 'Mark watched', icon: 'check', keys: 'W', disabled: !items.some(canMark) },
        { id: 'move', label: 'Move to', icon: 'bookmark', sub: moveMenu(items) },
        { id: 'remove', label: `Remove ${items.length} from library`, icon: 'trash-2', keys: 'Del', destructive: true, line: true },
      ];
  return menu.filter((i) => i !== false);
}
