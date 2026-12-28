import type { LibraryItem, MediaType, UpNextEntry } from '@zenith/api/lib/types';
import type { TonightItem } from '../tonight/model.ts';
import { epName } from '../library/view.ts';
import { nextFree, resolve, type Mine, type State } from './plans.ts';
import { daysFrom, whenLabel, type DayRow } from './weeks.ts';

// Under the Calendar's week: what comes next, what has no date yet, and what could fill a free
// evening. Pure, so tests run it.

export interface Coming {
  key: string;
  mediaType: MediaType;
  tmdbId: number;
  title: string;
  posterPath: string | null;
  day: string;
  /** "In 5 days" */
  when: string;
  /** "Saturday, then every week" */
  line: string;
}

const NOTES: Record<string, string> = { 'Series premiere': 'first episode', 'Season premiere': 'new season', 'Season finale': 'season finale' };

function dayWord(day: string, today: string, locale?: string): string {
  const near = daysFrom(today, day) < 7;
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(locale, { timeZone: 'UTC', ...(near ? { weekday: 'long' } : { month: 'short', day: 'numeric' }) });
}

/** Each title once, on the next day it has something you haven't seen. */
export function comingUp(byDay: Map<string, DayRow[]>, entries: UpNextEntry[], today: string, locale?: string): Coming[] {
  const found = new Map<string, { row: DayRow; days: string[] }>();
  for (const day of [...byDay.keys()].filter((d) => d >= today).sort())
    for (const row of byDay.get(day)!) {
      if (row.watched) continue;
      const key = `${row.mediaType}:${row.tmdbId}`;
      const known = found.get(key);
      if (known) known.days.push(day);
      else found.set(key, { row, days: [day] });
    }
  const say = (key: string, t: Pick<DayRow, 'mediaType' | 'tmdbId' | 'title' | 'posterPath'>, day: string, note: string): Coming => ({
    key,
    mediaType: t.mediaType,
    tmdbId: t.tmdbId,
    title: t.title,
    posterPath: t.posterPath,
    day,
    when: whenLabel(day, today, false),
    line: `${dayWord(day, today, locale)}, ${note}`,
  });
  const out = [...found].map(([key, { row, days }]) => {
    const weekly = days.length > 2 && days.every((d, i) => !i || daysFrom(days[i - 1], d) === 7);
    return say(key, row, days[0], (row.mark && NOTES[row.mark]) || (row.mediaType === 'movie' ? 'movie' : weekly ? 'then every week' : row.line));
  });
  // The calendar ends after some months; a show may know a later day.
  for (const { show, nextToAir: n } of entries) {
    const key = `tv:${show.tmdbId}`;
    if (!n?.airDate || n.airDate < today || found.has(key)) continue;
    out.push(say(key, { mediaType: 'tv', tmdbId: show.tmdbId, title: show.showName, posterPath: show.posterPath }, n.airDate, n.episode === 1 ? (n.season === 1 ? NOTES['Series premiere'] : NOTES['Season premiere']) : epName(n)));
  }
  return out.sort((a, b) => a.day.localeCompare(b.day));
}

export type ShowKind = 'all' | MediaType;

/** Shows you're up to date with that go on, and films still to come (`films`), without a day. Last watched first. */
export function undated(library: LibraryItem[], dated: Pick<Coming, 'mediaType' | 'tmdbId'>[], films: number[], kind: ShowKind): LibraryItem[] {
  const has = new Set(dated.map((d) => `${d.mediaType}:${d.tmdbId}`));
  const shows = library
    .filter((i) => i.mediaType === 'tv' && i.status === 'waiting' && !has.has(`tv:${i.tmdbId}`) && !/^(Ended|Cancell?ed)$/.test(i.tmdbStatus ?? ''))
    .sort((a, b) => (b.lastWatchedAt ?? '').localeCompare(a.lastWatchedAt ?? ''));
  return [...(kind === 'movie' ? [] : shows), ...(kind === 'tv' ? [] : library.filter((i) => i.mediaType === 'movie' && films.includes(i.tmdbId)))];
}

export interface Evening {
  item: LibraryItem;
  entry?: UpNextEntry;
  /** What a plan would get. */
  next: TonightItem;
}

/** What you could watch on a free evening: shows closest to their end first; the films on your list when there are none. */
export function evenings(mine: Mine, state: State, today: string, kind: ShowKind, notOut: Set<number>): Evening[] {
  const taken = new Set([...state.tonight, ...[...resolve(state.plans, state.tonight, mine, today).values()].flat().map((r) => r.item)].map((i) => i.id));
  const offer = (item: LibraryItem, entry?: UpNextEntry): Evening[] => {
    const next = nextFree({ mediaType: item.mediaType, tmdbId: item.tmdbId }, mine, taken);
    return next ? [{ item, entry, next }] : [];
  };
  const shows = [...mine.entries.values()].filter((e) => e.next?.aired && e.remaining > 0).sort((a, b) => a.remaining - b.remaining);
  const tv = kind === 'movie' ? [] : shows.flatMap((e) => offer(mine.items.get(`tv:${e.show.tmdbId}`) ?? e.show, e));
  if (kind === 'tv' || tv.length) return tv;
  const year = Number(today.slice(0, 4));
  return [...mine.items.values()]
    .filter((i) => i.mediaType === 'movie' && i.status === 'plan_to_watch' && !i.isWatched && !!i.year && i.year <= year && !notOut.has(i.tmdbId))
    .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''))
    .flatMap((i) => offer(i));
}
