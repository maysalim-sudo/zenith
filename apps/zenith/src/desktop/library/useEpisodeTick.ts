import { useRef, useState } from 'react';
import { addTitle, applyProgress, invalidateLibrary, removeItem } from '@zenith/api/data/library';
import type { LibraryItem, Position, ProgressAction } from '@zenith/api/lib/types';
import { showSnack } from '@/store/snack';
import { tickAction, tickLabel } from './episodes';
import { put, restore } from './titleActions';

/**
 * Ticking episodes of one show. The ticks move at once; the server hears of them one after the
 * other, so quick clicks end up in the right place. A show not in the library yet is added.
 */
export function useEpisodeTick(entry: LibraryItem | null, tmdbId: number) {
  const [mine, setMine] = useState<{ id: number; at: Position } | null>(null);
  const at = mine?.id === tmdbId ? mine.at : (entry?.progress ?? null);
  const latest = useRef(entry);
  if (entry || latest.current?.tmdbId !== tmdbId) latest.current = entry;
  const queue = useRef({ waiting: 0, last: Promise.resolve() });

  const run = (action: ProgressAction, to: Position, label: string) => {
    const before = entry && at ? { ...entry, progress: { ...entry.progress, season: at.season, episode: at.episode } } : null;
    setMine({ id: tmdbId, at: to });
    const q = queue.current;
    q.waiting++;
    q.last = q.last.then(async () => {
      try {
        const known = latest.current?.tmdbId === tmdbId ? latest.current : null;
        const item = known ?? (await addTitle({ tmdbId, mediaType: 'tv', status: 'watching' }));
        const after = await applyProgress(item, action);
        if (!known) latest.current = after;
        put(after);
        invalidateLibrary();
        showSnack({
          message: label,
          undo: () =>
            void (before ? restore(before) : removeItem(after))
              .catch((e: Error) => showSnack({ message: `Couldn’t put ${after.showName} back. ${e.message}`, tone: 'error', ms: 5000 }))
              .finally(() => invalidateLibrary()),
        });
      } catch (e) {
        showSnack({ message: `That didn’t save. ${(e as Error).message}`, tone: 'error', ms: 5000 });
      } finally {
        // What the library says counts again.
        if (--q.waiting === 0) setMine(null);
      }
    });
  };

  return {
    at,
    tick: (ep: Position, watched: boolean) => {
      const action = tickAction(ep, watched);
      run(action, { season: ep.season, episode: watched ? ep.episode : ep.episode - 1 }, tickLabel(ep, watched));
    },
    tickSeason: (season: { seasonNumber: number; name: string; episodeCount: number }, watched: boolean) =>
      watched
        ? run({ type: 'complete_season', season: season.seasonNumber }, { season: season.seasonNumber, episode: season.episodeCount }, `${season.name} watched`)
        : run({ type: 'set', season: season.seasonNumber, episode: 0 }, { season: season.seasonNumber, episode: 0 }, `${season.name} unmarked`),
  };
}
