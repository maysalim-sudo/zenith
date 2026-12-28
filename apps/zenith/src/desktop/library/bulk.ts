import type { LibraryItem } from '@zenith/api/lib/types';
import { plural } from '@zenith/api/lib/format';

// Doing one thing to many titles. Pure, so tests run it.

export interface BulkResult {
  done: LibraryItem[];
  failed: LibraryItem[];
  /** What the last failure said. */
  why?: string;
}

/** Runs `one` for each title, a few at a time; a failure doesn't stop the others. */
export async function runAll(items: LibraryItem[], one: (i: LibraryItem) => Promise<void>, atOnce = 4): Promise<BulkResult> {
  const failed = new Set<LibraryItem>();
  let why: string | undefined;
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = items[next++];
      try {
        await one(i);
      } catch (e) {
        failed.add(i);
        why = (e as Error).message;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(atOnce, items.length) }, worker));
  return { done: items.filter((i) => !failed.has(i)), failed: items.filter((i) => failed.has(i)), why };
}

/** "Moved 2 of 3 to Paused. Andor didn’t save." */
export function bulkMessage(verb: string, r: BulkResult, tail = ''): string {
  const { done, failed } = r;
  const all = done.length + failed.length;
  const [first, second] = failed.map((i) => i.showName);
  const bad = failed.length ? `${first}${failed.length === 1 ? '' : failed.length === 2 ? ` and ${second}` : ` and ${failed.length - 1} more`} didn’t save.` : '';
  if (!done.length) return bad;
  if (failed.length) return `${verb} ${done.length} of ${all}${tail}. ${bad}`;
  return `${verb} ${all === 1 ? done[0].showName : plural(all, 'title')}${tail}`;
}

/** Whether "Mark watched" does something: a film not seen yet, a show that has an episode to watch. */
export const canMark = (i: LibraryItem) => (i.mediaType === 'movie' ? !i.isWatched : i.status !== 'waiting' && i.status !== 'completed');
