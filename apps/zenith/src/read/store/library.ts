import type { TitleRef } from '@/read/sources/types';
import { addSaved, readLibrary, removeSaved, setShelf, type SavedTitle, type Shelf } from './libraryModel';
import { scopedPersisted } from './scoped';
import { track } from './outbox';
import { titleChanges } from './syncModel';

export * from './libraryModel';

export const libraryStore = scopedPersisted<SavedTitle[]>('library', [], readLibrary, (before, after) => track(titleChanges(before, after)));
const store = libraryStore;

export const useLibrary = store.use;
export const getLibrary = store.get;
export const saveTitle = (t: TitleRef, chapters: number, shelf?: Shelf) => store.set(addSaved(store.get(), t, chapters, Date.now(), shelf));
/** Puts a title on a shelf, saving it first if needed. */
export function shelveTitle(t: TitleRef, shelf: Shelf, chapters: number) {
  const list = store.get();
  store.set(list.some((s) => s.url === t.url) ? setShelf(list, t.url, shelf) : addSaved(list, t, chapters, Date.now(), shelf));
}
export const removeTitle = (url: string) => store.set(removeSaved(store.get(), url));
/** After looking at a saved title's chapters, they're no longer "new". */
export function seenChapters(url: string, chapters: number) {
  const list = store.get();
  if (!list.some((s) => s.url === url && s.knownChapters !== chapters)) return;
  store.set(list.map((s) => (s.url === url ? { ...s, knownChapters: chapters } : s)));
}
