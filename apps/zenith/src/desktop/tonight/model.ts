import type { LibraryItem, MediaType, UpNextEntry } from '@zenith/api/lib/types';
import { plural } from '@zenith/api/lib/format';
import { isAfter } from '../../lib/progress.ts';
import { canMark } from '../library/bulk.ts';
import { clock, epName } from '../library/view.ts';

// The plan for the evening and the strip of time it's drawn on. Pure, so tests run it.

export interface TonightItem {
  id: string;
  mediaType: MediaType;
  tmdbId: number;
  season?: number;
  episode?: number;
  title: string;
  line: string;
  /** TMDB's path of its picture. */
  art: string | null;
  minutes: number;
  /** The length is a guess. */
  about: boolean;
  /** Seen before it was planned, so having seen it doesn't take it off. */
  again?: true;
}

/** Pixels for a minute. */
export const PX = 4.8;
const GAP = 4;
/** A block with its gap is never narrower. */
const LEAST = 100;
const EPISODE = 45;
const FILM = 110;
/** Less than this isn't worth a slot. */
const ROOM = 15;
/** "Now 20:12" stands here; and what a mark's own words take. */
const NOW_WIDTH = 84;
const MARK_WIDTH = 44;

/** A film any time, a show when it has an episode you haven't seen. */
export const canPlan = (i: LibraryItem) => i.mediaType === 'movie' || canMark(i);

export function toItem(i: LibraryItem, entry: UpNextEntry | undefined): TonightItem {
  const known = { mediaType: i.mediaType, tmdbId: i.tmdbId, title: i.showName };
  if (i.mediaType === 'movie')
    return {
      ...known,
      id: `movie:${i.tmdbId}`,
      line: i.year ? `Movie · ${i.year}` : 'Movie',
      art: i.backdropPath ?? i.posterPath,
      minutes: i.runtime || FILM,
      about: !i.runtime,
      ...(i.isWatched ? { again: true as const } : null),
    };
  const next = entry?.next;
  const ep = next ?? { season: Math.max(1, i.progress.season), episode: i.progress.episode + 1 };
  const minutes = next?.runtime || i.runtime;
  return {
    ...known,
    id: `tv:${i.tmdbId}:${ep.season}:${ep.episode}`,
    season: ep.season,
    episode: ep.episode,
    line: next?.name ? `${epName(ep)} · ${next.name}` : epName(ep),
    art: i.backdropPath ?? next?.stillPath ?? i.posterPath,
    minutes: minutes || EPISODE,
    about: !minutes,
  };
}

export const add = (list: TonightItem[], item: TonightItem) => (list.some((i) => i.id === item.id) ? list : [...list, item]);
export const drop = (list: TonightItem[], id: string) => list.filter((i) => i.id !== id);

export function moveTo(list: TonightItem[], id: string, index: number): TonightItem[] {
  const from = list.findIndex((i) => i.id === id);
  if (from < 0 || index < 0 || index >= list.length || index === from) return list;
  const next = drop(list, id);
  next.splice(index, 0, list[from]);
  return next;
}

/** Without what you've seen since. */
export function takeWatched(list: TonightItem[], library: LibraryItem[]): TonightItem[] {
  if (!list.length) return list;
  const byKey = new Map(library.map((i) => [`${i.mediaType}:${i.tmdbId}`, i]));
  const left = list.filter((t) => {
    const i = byKey.get(`${t.mediaType}:${t.tmdbId}`);
    if (!i) return true;
    if (t.mediaType === 'movie') return t.again || !i.isWatched;
    return isAfter({ season: t.season!, episode: t.episode! }, i.progress);
  });
  return left.length === list.length ? list : left;
}

export interface Strip {
  /** `from`: minutes after now. */
  blocks: { id: string; x: number; width: number; from: number }[];
  /** Where the last block's place ends. */
  end: number;
  minutes: number;
  /** Whole minutes left up to the strip's right edge. */
  room: number | null;
}

const place = (minutes: number) => Math.max(minutes * PX, LEAST);

export function strip(list: TonightItem[], width: number): Strip {
  let x = 0;
  let from = 0;
  const blocks = list.map((i) => {
    const b = { id: i.id, x, width: place(i.minutes) - GAP, from };
    x += b.width + GAP;
    from += i.minutes;
    return b;
  });
  const room = Math.floor((width - x) / PX + 1e-6);
  return { blocks, end: x, minutes: from, room: room >= ROOM ? room : null };
}

const two = (n: number) => String(n).padStart(2, '0');
export const timeOf = (d: Date) => `${two(d.getHours())}:${two(d.getMinutes())}`;
const after = (now: Date, minutes: number) => new Date(now.getTime() + minutes * 60_000);

/** Every half hour, where it falls on the blocks: a short thing is drawn wider than it is long. */
export function ticks(s: Strip, list: TonightItem[], now: Date, width: number): { x: number; label: string }[] {
  const until = Math.max(width, s.end) - MARK_WIDTH;
  const out: { x: number; label: string }[] = [];
  for (let m = 30 - (now.getMinutes() % 30); ; m += 30) {
    let i = s.blocks.length - 1;
    while (i >= 0 && s.blocks[i].from > m) i--;
    const b = s.blocks[i];
    const inside = b && m < b.from + list[i].minutes;
    const each = inside && list[i].minutes * PX < LEAST ? LEAST / list[i].minutes : PX;
    const x = inside ? b.x + (m - b.from) * each : s.end + (m - s.minutes) * PX;
    if (x > until) return out;
    if (x >= NOW_WIDTH) out.push({ x, label: timeOf(after(now, m)) });
  }
}

/** Where a block goes, by its left edge as it's dragged; `others` is the strip without it. */
export const dropIndex = (others: Strip, x: number) => others.blocks.filter((b) => b.x + (b.width + GAP) / 2 < x).length;

export function summary(list: TonightItem[], now: Date): string {
  const minutes = list.reduce((n, i) => n + i.minutes, 0);
  return `${plural(list.length, 'thing')}, ${list.some((i) => i.about) ? 'about ' : ''}${clock(minutes)}. You’d finish at ${timeOf(after(now, minutes))}.`;
}

function isItem(v: unknown): v is TonightItem {
  const i = v as TonightItem | null;
  return (
    !!i &&
    [i.id, i.title, i.line].every((s) => typeof s === 'string') &&
    [i.tmdbId, i.minutes].every(Number.isFinite) &&
    (i.mediaType === 'movie' || (i.mediaType === 'tv' && Number.isFinite(i.season) && Number.isFinite(i.episode)))
  );
}

/** The saved plan; what can't be read is left out. */
export function readTonight(saved: string | null): TonightItem[] {
  try {
    const raw: unknown = JSON.parse(saved ?? '[]');
    return Array.isArray(raw) ? raw.filter(isItem) : [];
  } catch {
    return [];
  }
}
