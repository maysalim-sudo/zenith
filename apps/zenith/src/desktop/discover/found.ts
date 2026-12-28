import { addTitle, invalidateLibrary, removeItem } from '@zenith/api/data/library';
import type { CatalogItem, LibraryItem, Status } from '@zenith/api/lib/types';
import { showSnack } from '@/store/snack';
import { openTitle, play } from '@/watch/nav';
import { titleActions } from '../library/titleActions';

// What can be done with a title that isn't in the library yet.

/** Adds a title found on the server; what it became in the library, or null when it didn't save. */
export async function addFound(i: CatalogItem, status: Status): Promise<LibraryItem | null> {
  try {
    const added = await addTitle({ tmdbId: i.tmdbId, mediaType: i.mediaType, status });
    invalidateLibrary();
    return added;
  } catch (e) {
    showSnack({ message: `Couldn’t add ${i.title}. ${(e as Error).message}`, tone: 'error', ms: 5000 });
    return null;
  }
}

/** Takes it out of the library again. */
export async function forgetFound(item: LibraryItem): Promise<boolean> {
  try {
    await removeItem(item);
    invalidateLibrary();
    return true;
  } catch (e) {
    showSnack({ message: `Couldn’t remove ${item.showName}. ${(e as Error).message}`, tone: 'error', ms: 5000 });
    return false;
  }
}

/** Added once however often it's clicked while the first is on its way. */
const busy = new Set<string>();

export async function keepFound(i: CatalogItem, status: Status, shelf: string) {
  const id = `${i.mediaType}:${i.tmdbId}`;
  if (busy.has(id)) return;
  busy.add(id);
  const item = await addFound(i, status);
  busy.delete(id);
  if (item) showSnack({ message: `Added ${item.showName} to ${shelf}`, undo: () => void forgetFound(item) });
}

/** What a line of `foundMenu` does. */
export async function pickFound(id: string, i: CatalogItem, shelf: (status: Status) => string) {
  const [what, value] = id.split(':');
  switch (what) {
    case 'play':
      return i.mediaType === 'tv' ? play('tv', i.tmdbId, 1, 1) : play('movie', i.tmdbId);
    case 'open':
      return openTitle(i.mediaType, i.tmdbId);
    case 'window':
      return titleActions.window(i);
    case 'copy':
      return titleActions.copyLink([i]);
    case 'add':
      return keepFound(i, value as Status, shelf(value as Status));
    case 'tonight': {
      const item = await addFound(i, i.mediaType === 'movie' ? 'plan_to_watch' : 'watching');
      if (item) await titleActions.tonight([item], async () => void (await forgetFound(item)));
    }
  }
}
