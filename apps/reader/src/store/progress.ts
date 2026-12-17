import type { TitleRef } from '@/sources/types';
import { markRead, readProgress, setPage, type Progress } from './progressModel';
import { persisted } from './persisted';

export * from './progressModel';

const store = persisted<Progress>('zenith-reader:progress', {}, readProgress);

export const useProgress = store.use;
export const getProgress = store.get;
export const savePage = (titleUrl: string, chapter: { url: string; name: string }, page: number, title?: TitleRef) =>
  store.set(setPage(store.get(), titleUrl, chapter, page, Date.now(), title));
export const saveRead = (titleUrl: string, chapterUrl: string) => store.set(markRead(store.get(), titleUrl, chapterUrl));
