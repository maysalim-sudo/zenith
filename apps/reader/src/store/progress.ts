import type { TitleRef } from '@/sources/types';
import { markChapters, markRead, readProgress, readUpTo, setPage, type Progress } from './progressModel';
import { persisted } from './persisted';

export * from './progressModel';

const store = persisted<Progress>('zenith-reader:progress', {}, readProgress);

export const useProgress = store.use;
export const getProgress = store.get;
export const savePage = (titleUrl: string, chapter: { url: string; name: string }, page: number, title?: TitleRef) =>
  store.set(setPage(store.get(), titleUrl, chapter, page, Date.now(), title));
export const saveRead = (titleUrl: string, chapterUrl: string) => store.set(markRead(store.get(), titleUrl, chapterUrl));
export const markChaptersRead = (titleUrl: string, chapterUrls: string[], read: boolean) => store.set(markChapters(store.get(), titleUrl, chapterUrls, read, Date.now()));
export const readUpToHere = (titleUrl: string, chapters: { url: string; name: string }[], chapterUrl: string, title?: TitleRef) =>
  store.set(readUpTo(store.get(), titleUrl, chapters, chapterUrl, Date.now(), title));
