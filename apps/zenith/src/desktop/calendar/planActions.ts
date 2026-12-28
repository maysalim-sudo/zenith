import { localToday } from '@/home/continue';
import { showSnack } from '@/store/snack';
import { epName } from '../library/view';
import type { MenuItem } from '../menu/items';
import type { TonightItem } from '../tonight/model';
import { planned } from './planStore';
import { move, resolve, takeOff, type Mine, type Place, type Planned, type State } from './plans';
import { say } from './say';
import { addDays, daysFrom } from './weeks';

// Planning from the Calendar: by dragging, from the menus and with the keys. Each says what it did, with Undo.

const named = (i: TonightItem) => (i.season === undefined ? i.title : `${i.title} ${epName({ season: i.season, episode: i.episode! })}`);

/** "Tonight", "Tuesday", "January 22". */
export function dayName(day: string, today: string): string {
  const n = daysFrom(today, day);
  return n === 0 ? 'Tonight' : n > 0 && n < 7 ? say(day, { weekday: 'long' }) : say(day, { day: 'numeric', month: 'long' });
}

/** The next days, for a menu; without the one it's on. */
export function dayMenu(from: number, except?: string): MenuItem[] {
  const today = localToday();
  return Array.from({ length: 7 - from }, (_, i) => addDays(today, i + from))
    .filter((d) => d !== except)
    .map((d) => ({ id: `day:${d}`, label: dayName(d, today) }));
}

function put(next: State, message: string) {
  const before = planned.now();
  planned.put(next);
  showSnack({ message, undo: () => planned.put(before) });
}

/** What a plan on this day would get; null when it can't go there. */
export function preview(mine: Mine, what: Planned, from: Place | null, to: string): { state: State; item: TonightItem } | 'same' | 'none' {
  const today = localToday();
  const state = move(planned.now(), mine, today, what, from, to);
  if (typeof state === 'string') return state;
  return { state, item: to === today ? state.tonight.at(-1)! : resolve(state.plans, state.tonight, mine, today).get(to)!.at(-1)!.item };
}

export function planOn(mine: Mine, what: Planned, from: Place | null, to: string) {
  const got = preview(mine, what, from, to);
  const title = mine.items.get(`${what.mediaType}:${what.tmdbId}`)?.showName ?? 'This';
  const day = dayName(to, localToday());
  if (got === 'none') return showSnack({ message: `There’s no more of ${title} to plan` });
  if (got === 'same') return from ? undefined : showSnack({ message: `${title} is already planned for that day` });
  const tonight = day === 'Tonight';
  put(got.state, from ? `Moved ${title} to ${day}` : tonight ? `Added ${named(got.item)} to Tonight` : `Planned ${named(got.item)} for ${day}`);
}

export const takePlanOff = (place: Place, title: string) => put(takeOff(planned.now(), localToday(), place), `Took ${title} off ${dayName(place.day, localToday())}`);
