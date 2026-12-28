import type { Position, ProgressAction } from '@zenith/api/lib/types';
import { isAfter } from '../../lib/progress.ts';
import { epName } from './view.ts';

// Episodes and their ticks. Pure, so tests run it. Your place in a show is one position:
// ticking an episode means everything up to it.

export type EpisodeState = 'watched' | 'next' | 'open' | 'unaired';

/** Specials don't count, and what hasn't aired can't have been watched. */
export const canTick = (ep: Position, lastAired: Position | null) => ep.season > 0 && !!lastAired && !isAfter(ep, lastAired);

export function episodeState(ep: Position, progress: Position | null, lastAired: Position | null, next: Position | null): EpisodeState {
  if (ep.season === 0) return 'open';
  if (progress && !isAfter(ep, progress)) return 'watched';
  if (!canTick(ep, lastAired)) return 'unaired';
  return next && next.season === ep.season && next.episode === ep.episode ? 'next' : 'open';
}

export const tickAction = (ep: Position, watched: boolean): ProgressAction => ({ type: 'set', season: ep.season, episode: watched ? ep.episode : ep.episode - 1 });
export const tickLabel = (ep: Position, watched: boolean) => (watched ? `Watched up to ${epName(ep)}` : `Unmarked from ${epName(ep)}`);

/** The season to show first: the one asked for, the next episode's, or the first real one. */
export function openingSeason(seasons: { seasonNumber: number }[], next: Position | null, asked: number | null): number {
  const has = (n: number | null | undefined) => seasons.some((s) => s.seasonNumber === n);
  if (has(asked)) return asked!;
  if (has(next?.season)) return next!.season;
  const real = seasons.map((s) => s.seasonNumber).filter((n) => n > 0);
  return real.length ? Math.min(...real) : (seasons[0]?.seasonNumber ?? 1);
}
