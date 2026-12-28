import { invoke } from '@tauri-apps/api/core';
import type { LibraryItem } from '@zenith/api/lib/types';
import { showSnack } from '@/store/snack';
import { isDesktopApp } from '@/ui/desktop';

/** A film or show in a window of its own (a browser: in a tab); one that's open already comes to the front. */
export const openWindow = (i: Pick<LibraryItem, 'mediaType' | 'tmdbId'>) => openPath(`/title/${i.mediaType}/${i.tmdbId}`);

/** A title's address in a window of its own; Rust takes only letters, digits and % in it. */
export function openPath(path: string) {
  if (!isDesktopApp) return void window.open(path, '_blank');
  invoke('open_window', { path }).catch((e) => showSnack({ message: `Couldn’t open a new window. ${e}`, tone: 'error', ms: 5000 }));
}
