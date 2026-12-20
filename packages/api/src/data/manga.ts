import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { importBatches, toImport, type LocalProgress, type MangaImport, type MangaProgress, type MangaTitle } from '../lib/manga';
import { useScope, useSession } from '../store/session';

export * from '../lib/manga';

// Manga on the Zenith account: shelves and reading progress, shared by every device you sign in on.
// Only signed-in users have them; Reader keeps a guest's manga on the phone.

const KEY = 'manga';

/** Everything on the account: titles newest saved first, progress newest read first. */
export function useMangaAccount() {
  const signedIn = useSession((s) => !!s.user);
  const scope = useScope();
  return useQuery({
    queryKey: [KEY, scope],
    enabled: signedIn,
    staleTime: 60_000,
    queryFn: ({ signal }) => fetchManga(signal),
  });
}

export const fetchManga = (signal?: AbortSignal) => api<MangaImport>('/manga', { signal });

export const saveMangaTitle = (title: MangaTitle) => api<{ title: MangaTitle }>('/manga/titles', { method: 'PUT', body: title }).then((r) => r.title);

export const removeMangaTitle = (url: string) => api<{ ok: true }>(`/manga/titles?url=${encodeURIComponent(url)}`, { method: 'DELETE' });

/** Saves where you are. If another device saved a newer place, the server keeps that one and returns it. */
export const saveMangaProgress = (progress: MangaProgress) =>
  api<{ progress: MangaProgress }>('/manga/progress', { method: 'PUT', body: progress }).then((r) => r.progress);

export const removeMangaProgress = (titleUrl: string) => api<{ ok: true }>(`/manga/progress?titleUrl=${encodeURIComponent(titleUrl)}`, { method: 'DELETE' });

/**
 * Uploads Reader's local library and progress into the account, merging with what is there
 * (safe to repeat). Returns how many titles were added and how many progress entries were sent.
 */
export async function uploadLocalManga(library: MangaTitle[], progress: LocalProgress) {
  const total = { titles: 0, progress: 0 };
  for (const batch of importBatches(toImport(library, progress))) {
    const r = await api<{ titles: number; progress: number }>('/manga/import', { method: 'POST', body: batch, timeoutMs: 30_000 });
    total.titles += r.titles;
    total.progress += r.progress;
  }
  return total;
}
