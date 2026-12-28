import { episodeCode } from '@zenith/api/lib/format';
import { positionLabel } from '@zenith/api/lib/watchLink';
import { isAfter } from '../../lib/progress.ts';

// What Play starts and what its button says. Pure, so tests run it.

export interface EpisodeRef {
  season: number;
  episode: number;
}

/**
 * A show's episode to play: the one after your progress, else the first of the next season;
 * everything watched plays the last one again. Specials (season 0) are left out.
 */
export function nextToPlay(seasons: { seasonNumber: number; episodeCount: number }[], progress: EpisodeRef | null): EpisodeRef {
  const real = seasons.filter((s) => s.seasonNumber > 0).sort((a, b) => a.seasonNumber - b.seasonNumber);
  const prog = progress ?? { season: real[0]?.seasonNumber ?? 1, episode: 0 };
  const cur = real.find((s) => s.seasonNumber === prog.season);
  if (cur && prog.episode < cur.episodeCount) return { season: prog.season, episode: prog.episode + 1 };
  const after = real.find((s) => s.seasonNumber > prog.season);
  if (after) return { season: after.seasonNumber, episode: 1 };
  return { season: Math.max(1, prog.season), episode: Math.max(1, prog.episode) };
}

/** The episode after this one, over the end of a season; with `lastAired`, only once it's out. */
export function episodeAfter(seasons: { seasonNumber: number; episodeCount: number }[], ep: EpisodeRef, lastAired?: EpisodeRef | null): EpisodeRef | null {
  const count = (n: number) => (n > 0 ? (seasons.find((s) => s.seasonNumber === n)?.episodeCount ?? 0) : 0);
  const next = ep.episode < count(ep.season) ? { season: ep.season, episode: ep.episode + 1 } : count(ep.season + 1) ? { season: ep.season + 1, episode: 1 } : null;
  return next && lastAired && isAfter(next, lastAired) ? null : next;
}

/** "Play S01E02", "Resume S01E02 · 32 min in", "Play" (a movie). */
export function playLabel(mediaType: 'tv' | 'movie', ep: EpisodeRef | null, at: { seconds: number } | null | undefined): string {
  const code = mediaType === 'tv' && ep ? ` ${episodeCode(ep.season, ep.episode)}` : '';
  return at ? `Resume${code} · ${positionLabel(at.seconds)}` : `Play${code}`;
}
