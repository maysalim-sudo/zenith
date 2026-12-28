import { emit, listen } from '@tauri-apps/api/event';
import { invalidateLibrary, libraryChanged, queryClient } from '@zenith/api/data/library';
import { useGuest } from '@zenith/api/store/guest';
import { useSession } from '@zenith/api/store/session';
import { libraryStore } from '@/read/store/library';
import { reloadOutbox } from '@/read/store/outbox';
import { progressStore } from '@/read/store/progress';
import { reloadReadingSettings } from '@/read/store/settings';
import { usePrefs } from '@/store/prefs';
import { reloadSearchPrefs } from '@/store/searchPrefs';
import { reloadSettings } from '@/store/settings';
import { isDesktopApp } from '@/ui/desktop';
import { reloadLastServer } from '@/watch/player/lastServer';
import { reloadWatchSettings } from '@/watch/store/settings';
import { planned } from '../calendar/planStore';
import { calendarDays } from '../calendar/store';
import { reloadDesktopSettings } from '../settings/store';
import { tonight } from '../tonight/store';
import { windowLabel } from './label';
import { onStored, type Stored } from './stored';

// Every window of the app is a page of its own with its own copy of everything saved. When one
// saves something, the others read it again at once, so an older copy is never saved over it.

const SETTINGS: Record<string, () => unknown> = {
  'zenith-prefs': () => usePrefs.persist.rehydrate(),
  'zenith-search': reloadSearchPrefs,
  'zenith-last-server': reloadLastServer,
  'zenith-tracker:settings': reloadSettings,
  'zenith-watch:settings': reloadWatchSettings,
  'zenith-read:settings': reloadReadingSettings,
  'zenith-desktop:settings': reloadDesktopSettings,
};

/** What the other windows changed on the server, or in the guest's library. */
const refresh = () => {
  invalidateLibrary(queryClient, false);
  void queryClient.invalidateQueries({ queryKey: ['positions'] });
};

const RELOAD: Record<Stored, (key: string) => unknown> = {
  guest: async () => {
    await useGuest.persist.rehydrate();
    refresh();
  },
  session: () => useSession.persist.rehydrate(),
  library: () => libraryStore.reload(),
  progress: () => progressStore.reload(),
  outbox: () => reloadOutbox(),
  settings: (key) => SETTINGS[key]?.(),
  tonight: () => tonight.reload(),
  calendar: () => calendarDays.reload(),
  plans: () => planned.reload(),
};

let started = false;
export function startSync() {
  if (!isDesktopApp || started) return;
  started = true;
  // The browser tells every other window of the app, and only them, once the new value is there.
  window.addEventListener('storage', (e) => {
    const store = e.key && onStored(e.key);
    if (store) void RELOAD[store](e.key!);
  });
  // Signed in, the library is on the server: the window that changed it says so.
  libraryChanged.add(() => void emit('zenith:library', windowLabel));
  void listen<string>('zenith:library', (e) => e.payload !== windowLabel && refresh());
}
