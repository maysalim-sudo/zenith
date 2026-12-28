import { addTitle, applyProgress, invalidateLibrary, predictAfterWatch, queryClient, removeItem, updateItem } from '@zenith/api/data/library';
import { tvQuery } from '@zenith/api/data/catalog';
import { itemKey, plural, STATUS_LABEL } from '@zenith/api/lib/format';
import type { LibraryItem, NextEpisode, Position, Status, UpNext, UpNextEntry } from '@zenith/api/lib/types';
import { isAfter } from '@/lib/progress';
import { hidePending, unhidePending } from '@/store/pendingRemoval';
import { showSnack } from '@/store/snack';
import { undoPlan } from '@/watch/lib/checkOff';
import { nextToPlay } from '@/watch/lib/playLabel';
import { openTitle, play } from '@/watch/nav';
import { shelfOf } from '../menu/items';
import { openWindow } from '../windows/open';
import { canPlan, toItem } from '../tonight/model';
import { tonight } from '../tonight/store';
import { bulkMessage, canMark, runAll, type BulkResult } from './bulk';
import { epName } from './view';

// Everything that can be done to titles on a shelf: from the menu, the keys, the bar and the
// details pane. One message for each, however many titles, and its Undo puts all of them back.

const key = (i: LibraryItem) => itemKey(i.mediaType, i.tmdbId);

/** The saved shelf shows the answer at once; the server's own list follows. */
export function put(item: LibraryItem) {
  queryClient.setQueriesData<LibraryItem[]>({ queryKey: ['library'] }, (list) => list?.map((i) => (key(i) === key(item) ? { ...i, ...item } : i)));
}

const entryOf = (i: LibraryItem): UpNextEntry | undefined =>
  queryClient
    .getQueriesData<UpNext>({ queryKey: ['upNext'] })
    .flatMap(([, d]) => (d ? [...d.watching, ...d.waiting] : []))
    .find((e) => e.show.tmdbId === i.tmdbId && i.mediaType === 'tv');

/** Puts a title back as it was. */
export async function restore(before: LibraryItem): Promise<void> {
  let now = before;
  for (const step of undoPlan(before)) {
    if (step.kind === 'progress') now = await applyProgress(now, { type: 'set', season: step.season, episode: step.episode });
    else if (step.kind === 'unwatch') now = await applyProgress(now, { type: 'unwatch' });
    else if (step.kind === 'status') now = await updateItem(now, { status: step.status });
  }
  put(now);
}

function report(message: string, r: BulkResult, back: (before: LibraryItem) => Promise<void>) {
  if (!r.done.length) return showSnack({ message: r.why ? `${message} ${r.why}` : message, tone: 'error', ms: 5000 });
  showSnack({
    message,
    undo: () =>
      void runAll(r.done, back).then((u) => {
        invalidateLibrary();
        if (u.failed.length) showSnack({ message: bulkMessage('Put back', u), tone: 'error', ms: 5000 });
      }),
  });
}

async function change(items: LibraryItem[], one: (i: LibraryItem) => Promise<LibraryItem>): Promise<BulkResult> {
  const r = await runAll(items, async (i) => put(await one(i)));
  invalidateLibrary();
  return r;
}

async function watched(items: LibraryItem[]) {
  const able = items.filter(canMark);
  if (!able.length) return showSnack({ message: items.length === 1 ? `Nothing new to watch in ${items[0].showName}` : 'Nothing new to watch in these' });
  const single = able.length === 1 ? able[0] : null;
  const entry = single ? entryOf(single) : undefined;
  if (entry?.next) {
    // The line under the poster moves on at once.
    await queryClient.cancelQueries({ queryKey: ['upNext'] });
    queryClient.setQueriesData<UpNext>({ queryKey: ['upNext'] }, (d) => d && { ...d, watching: d.watching.map((e) => (e.show.tmdbId === entry.show.tmdbId && e.next ? predictAfterWatch(e) : e)) });
  }
  let after: LibraryItem | undefined;
  const r = await change(able, async (i) => (after = await applyProgress(i, { type: 'watch' })));
  // A show moves on by one episode, so the message says which.
  const shows = able.every((i) => i.mediaType === 'tv');
  const message =
    single && shows && r.done.length && after ? `${epName(after.progress)} watched · ${single.showName}` : bulkMessage('Marked', r, shows ? ' watched, one episode each' : ' watched');
  report(message, r, restore);
}

async function unwatched(film: LibraryItem) {
  const r = await change([film], (i) => applyProgress(i, { type: 'unwatch' }));
  report(bulkMessage('Marked', r, ' not watched'), r, async (i) => put(await applyProgress({ ...i, isWatched: false }, { type: 'watch' })));
}

/** A film that may not be in the library yet: marking it puts it there. */
async function markFilm(tmdbId: number, item: LibraryItem | null, seen: boolean) {
  if (item) return seen ? watched([item]) : unwatched(item);
  try {
    const added = await addTitle({ tmdbId, mediaType: 'movie', status: 'completed' });
    invalidateLibrary();
    showSnack({ message: `${added.showName} watched`, undo: () => void removeItem(added).catch(() => {}).then(() => invalidateLibrary()) });
  } catch (e) {
    showSnack({ message: `That didn’t save. ${(e as Error).message}`, tone: 'error', ms: 5000 });
  }
}

async function moveTo(items: LibraryItem[], status: Status) {
  const able = items.filter((i) => shelfOf(i) !== status);
  if (!able.length) return;
  const r = await change(able, (i) => updateItem(i, { status }));
  const to = able.every((i) => i.mediaType === 'movie') && status === 'completed' ? 'Watched' : STATUS_LABEL[status];
  report(bulkMessage('Moved', r, ` to ${to}`), r, async (before) => {
    const now: LibraryItem = { ...before, status, isWatched: before.mediaType === 'movie' ? status === 'completed' : before.isWatched };
    put(await updateItem(now, { status: before.status }));
  });
}

async function rate(item: LibraryItem, rating: number | null) {
  const r = await change([item], (i) => updateItem(i, { rating }));
  const said = rating ? `Gave ${item.showName} ${plural(rating / 2, 'star')}` : `Took your rating off ${item.showName}`;
  report(r.done.length ? said : bulkMessage('', r), r, async (before) => put(await updateItem(before, { rating: before.rating ?? null })));
}

/** Gone from the shelf at once; really removed when the message goes, so Undo has nothing to put back. */
function remove(items: LibraryItem[]) {
  if (!items.length) return;
  const show = () => items.forEach((i) => unhidePending(key(i)));
  items.forEach((i) => hidePending(key(i)));
  showSnack({
    message: bulkMessage('Removed', { done: items, failed: [] }),
    undo: show,
    onCommit: () =>
      void runAll(items, removeItem).then(async (r) => {
        const gone = new Set(r.done.map(key));
        queryClient.setQueriesData<LibraryItem[]>({ queryKey: ['library'] }, (list) => list?.filter((i) => !gone.has(key(i))));
        show();
        invalidateLibrary();
        if (r.failed.length) showSnack({ message: bulkMessage('Removed', r), tone: 'error', ms: 5000 });
      }),
  });
}

async function copyLink(items: Pick<LibraryItem, 'mediaType' | 'tmdbId'>[]) {
  try {
    await navigator.clipboard.writeText(items.map((i) => `https://www.themoviedb.org/${i.mediaType}/${i.tmdbId}`).join('\n'));
    showSnack({ message: items.length === 1 ? 'Link copied' : `${items.length} links copied` });
  } catch {
    showSnack({ message: 'Couldn’t copy the link', tone: 'error' });
  }
}

/** The episode Play starts: the next one, or the newest there is when you're up to date. */
export function toPlay(seasons: { seasonNumber: number; episodeCount: number }[], progress: Position | null, lastAired: Position | null) {
  const next = nextToPlay(seasons, progress);
  return lastAired && isAfter(next, lastAired) ? { season: lastAired.season, episode: lastAired.episode } : next;
}

/** A show's next episode. How long the seasons are is only known from the show itself. */
async function nextOf(i: LibraryItem): Promise<Pick<NextEpisode, 'season' | 'episode'>> {
  const next = entryOf(i)?.next;
  if (next?.aired) return next;
  const show = await queryClient.fetchQuery(tvQuery(i.tmdbId)).catch(() => null);
  return show ? toPlay(show.seasons, i.progress, show.lastAired) : { season: Math.max(1, i.progress.season), episode: i.progress.episode + 1 };
}

async function playTitle(i: LibraryItem) {
  if (i.mediaType === 'movie') return play('movie', i.tmdbId);
  const e = await nextOf(i);
  play('tv', i.tmdbId, e.season, e.episode);
}

/** `forget`: these were put in the library for this; Undo takes them out of it again. */
async function plan(items: LibraryItem[], forget?: () => Promise<void>) {
  const able = items.filter(canPlan);
  if (!able.length && forget) return showSnack({ message: `Added ${items[0].showName} to your library. There’s nothing to watch yet.`, undo: () => void forget() });
  if (!able.length) return showSnack({ message: items.length === 1 ? `Nothing new to watch in ${items[0].showName}` : 'Nothing new to watch in these' });
  const found = await Promise.all(
    able.map(async (i) => toItem(i, i.mediaType === 'movie' ? undefined : ({ ...entryOf(i), next: { ...(await nextOf(i)), aired: true } } as UpNextEntry)))
  );
  const before = tonight.now();
  const added = found.filter((n) => !before.some((b) => b.id === n.id));
  const name = (n: { title: string; season?: number; episode?: number }) => (n.season === undefined ? n.title : `${n.title} ${epName({ season: n.season, episode: n.episode! })}`);
  if (!added.length) return showSnack({ message: found.length === 1 ? `${name(found[0])} is already in Tonight` : 'These are already in Tonight' });
  added.forEach(tonight.add);
  showSnack({
    message: `Added ${added.length === 1 ? name(added[0]) : plural(added.length, 'title')} to ${forget ? 'your library and ' : ''}Tonight`,
    undo: () => {
      added.forEach((n) => tonight.drop(n.id));
      void forget?.();
    },
  });
}

export const titleActions = { play: playTitle, open: (i: LibraryItem) => openTitle(i.mediaType, i.tmdbId), watched, unwatched, markFilm, tonight: plan, moveTo, rate, copyLink, remove, window: openWindow };

/** What a line of `titleMenu` does. */
export function pickTitle(id: string, items: LibraryItem[]) {
  const [what, value] = id.split(':');
  switch (what) {
    case 'play':
      return void titleActions.play(items[0]);
    case 'tonight':
      return void titleActions.tonight(items);
    case 'open':
      return titleActions.open(items[0]);
    case 'window':
      return titleActions.window(items[0]);
    case 'watched':
      return void titleActions.watched(items);
    case 'unwatched':
      return void titleActions.unwatched(items[0]);
    case 'move':
      return void titleActions.moveTo(items, value as Status);
    case 'rate':
      return void titleActions.rate(items[0], value === 'none' ? null : Number(value));
    case 'copy':
      return void titleActions.copyLink(items);
    case 'remove':
      return titleActions.remove(items);
  }
}
