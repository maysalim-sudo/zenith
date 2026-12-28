import type { CalendarEpisode, LibraryItem, MediaType } from '@zenith/api/lib/types';
import { isAfter } from '../../lib/progress.ts';
import { epName } from '../library/view.ts';

// The Calendar's days: which ones a week or month has, and what is on each. A day is 'YYYY-MM-DD'
// where you are; the sums are done in UTC, where every day has 24 hours. Pure, so tests run it.

export type FirstDay = 0 | 1 | 6;
export type Span = 'week' | 'month';

const KEEP = 60;
/** The server marks the last episode it knows of; a show that counts on for years has no season to end. */
const LONGEST = 60;

const utc = (day: string) => new Date(`${day}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(day: string, n: number): string {
  const d = utc(day);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

export const daysFrom = (a: string, b: string) => Math.round((utc(b).getTime() - utc(a).getTime()) / 86_400_000);

/** The day a week starts on, from what the system knows of its language (1 Monday to 7 Sunday). */
export function firstDay(info: { firstDay?: number } | undefined): FirstDay {
  return info?.firstDay === 7 ? 0 : info?.firstDay === 6 ? 6 : 1;
}

const startOf = (day: string, first: FirstDay) => addDays(day, -((utc(day).getUTCDay() - first + 7) % 7));

export function weekOf(day: string, first: FirstDay): string[] {
  const start = startOf(day, first);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

const firstOfMonth = (day: string, add = 0) => {
  const d = utc(`${day.slice(0, 7)}-01`);
  d.setUTCMonth(d.getUTCMonth() + add);
  return iso(d);
};

/** Whole weeks, with the days of the months beside it. */
export function monthOf(day: string, first: FirstDay): string[] {
  const start = startOf(firstOfMonth(day), first);
  const weeks = Math.ceil((daysFrom(start, addDays(firstOfMonth(day, 1), -1)) + 1) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
}

export const stepBy = (span: Span, day: string, by: -1 | 1) => (span === 'week' ? addDays(day, by * 7) : firstOfMonth(day, by));

/** "21 to 27 December", or "December 21 to 27" where the month is said first. */
export function rangeLabel(span: Span, day: string, first: FirstDay, today: string, locale?: string, names: 'long' | 'short' = 'long'): string {
  const month = (d: string) => utc(d).toLocaleDateString(locale, { month: names, timeZone: 'UTC' });
  const year = (d: string) => d.slice(0, 4);
  if (span === 'month') return `${month(day)}${year(day) === year(today) ? '' : ` ${year(day)}`}`;
  const [from, to] = [weekOf(day, first)[0], weekOf(day, first)[6]];
  const n = (d: string) => String(Number(d.slice(8)));
  const parts = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).formatToParts(0).map((p) => p.type);
  const monthFirst = parts.indexOf('month') < parts.indexOf('day');
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  const toYear = year(to) === year(today) && year(from) === year(to) ? '' : year(to);
  const fromYear = year(from) === year(to) ? '' : year(from);
  const date = (d: string, y: string, bare: boolean) => {
    if (monthFirst) return `${bare ? '' : `${month(d)} `}${n(d)}${y ? `, ${y}` : ''}`;
    return [n(d), bare ? '' : month(d), y].filter(Boolean).join(' ');
  };
  return `${date(from, fromYear, sameMonth && !monthFirst)} to ${date(to, toYear, sameMonth && monthFirst)}`;
}

const episodeKey = (e: CalendarEpisode) => `${e.tmdbId}:${e.season}:${e.episode}`;

/**
 * The server sends only what comes, so the days it once sent are kept. Its answer wins for what's in it.
 * Today is kept too: after a show's last episode the server knows no next one, and its day is UTC's.
 */
export function remember(saved: CalendarEpisode[], fresh: CalendarEpisode[], today: string): CalendarEpisode[] {
  const now = new Set(fresh.map(episodeKey));
  const oldest = addDays(today, -KEEP);
  const past = saved.filter((e) => e.airDate <= today && !now.has(episodeKey(e)));
  return [...past, ...fresh].filter((e) => e.airDate >= oldest).sort((a, b) => a.airDate.localeCompare(b.airDate));
}

export interface Film {
  tmdbId: number;
  title: string;
  posterPath: string | null;
  releaseDate: string;
}

export interface DayRow {
  key: string;
  mediaType: MediaType;
  tmdbId: number;
  title: string;
  posterPath: string | null;
  /** "S1 E1–3", or "Movie". */
  line: string;
  /** A first or last episode. */
  mark: string | null;
  /** The episode's own name, when it's one episode. */
  name: string;
  watched: boolean;
}

/** 1, 2, 3 → "1–3"; 1, 3 → "1, 3". */
function numbers(list: number[]): string {
  const runs: [number, number][] = [];
  for (const n of list) {
    const last = runs.at(-1);
    if (last && n === last[1] + 1) last[1] = n;
    else if (n !== last?.[1]) runs.push([n, n]);
  }
  return runs.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', ');
}

/** What is on one day: a line for each show, then the films. Only what is still in your library. */
export function dayRows(day: string, episodes: CalendarEpisode[], films: Film[], library: LibraryItem[]): DayRow[] {
  const mine = new Map(library.filter((i) => i.status !== 'dropped').map((i) => [`${i.mediaType}:${i.tmdbId}`, i]));
  const shows = new Map<string, CalendarEpisode[]>();
  for (const e of episodes) {
    if (e.airDate !== day || !mine.has(`tv:${e.tmdbId}`)) continue;
    const key = `tv:${e.tmdbId}:${e.season}`;
    shows.set(key, [...(shows.get(key) ?? []), e]);
  }
  const rows = [...shows].map(([key, all]): DayRow => {
    const list = all.sort((a, b) => a.episode - b.episode);
    const [one] = list;
    const last = list.at(-1)!;
    const mark = list.some((e) => e.isPremiere) ? (one.season === 1 ? 'Series premiere' : 'Season premiere') : list.some((e) => e.isFinale && e.episode <= LONGEST) ? 'Season finale' : null;
    return {
      key,
      mediaType: 'tv',
      tmdbId: one.tmdbId,
      title: one.showName,
      posterPath: one.posterPath,
      line: list.length === 1 ? epName(one) : `S${one.season} E${numbers(list.map((e) => e.episode))}`,
      mark,
      name: list.length === 1 ? one.name : '',
      watched: !isAfter(last, mine.get(`tv:${one.tmdbId}`)!.progress),
    };
  });
  const out = films
    .filter((f) => f.releaseDate === day && mine.has(`movie:${f.tmdbId}`))
    .map((f): DayRow => ({ key: `movie:${f.tmdbId}`, mediaType: 'movie', tmdbId: f.tmdbId, title: f.title, posterPath: f.posterPath, line: 'Movie', mark: null, name: '', watched: !!mine.get(`movie:${f.tmdbId}`)!.isWatched }));
  return [...rows, ...out];
}

/** Films on Plan to watch that may still have to come out. */
export const filmsToAsk = (library: LibraryItem[], today: string): number[] =>
  library.filter((i) => i.mediaType === 'movie' && i.status === 'plan_to_watch' && (!i.year || i.year >= Number(today.slice(0, 4)))).map((i) => i.tmdbId);

export function whenLabel(day: string, today: string, watched: boolean): string {
  if (watched) return 'Watched';
  const n = daysFrom(today, day);
  if (n < 0) return 'Not watched yet';
  return n === 0 ? 'Out today' : n === 1 ? 'Tomorrow' : `In ${n} days`;
}
