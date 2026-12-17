import type { TitleRef } from '@/sources/types';
import { addSaved, readLibrary, removeSaved, type SavedTitle } from './libraryModel';
import { persisted } from './persisted';

export * from './libraryModel';

const store = persisted<SavedTitle[]>('zenith-reader:library', [], readLibrary);

export const useLibrary = store.use;
export const getLibrary = store.get;
export const saveTitle = (t: TitleRef, chapters: number) => store.set(addSaved(store.get(), t, chapters, Date.now()));
export const removeTitle = (url: string) => store.set(removeSaved(store.get(), url));
/** After looking at a saved title's chapters, they're no longer "new". */
export function seenChapters(url: string, chapters: number) {
  const list = store.get();
  if (!list.some((s) => s.url === url && s.knownChapters !== chapters)) return;
  store.set(list.map((s) => (s.url === url ? { ...s, knownChapters: chapters } : s)));
}
