import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { showSnack } from '@/store/snack';
import { getSettings, useSettingsLoaded } from '@/store/settings';
import { words, type Phase } from './model';
import { freeToLoad, updater } from './platform';
import { shareUpdates } from './share';
import { createUpdates } from './updates';
import { VERSION } from './version';

const FIRST_LOOK = 15_000; // after the start is over
const AGAIN = 6 * 60 * 60_000;
const phone = Platform.OS !== 'web';

/** null: nothing here can be updated (a browser, an iPhone). */
export const updates = updater && createUpdates(updater, { mayLoad: async () => getSettings().autoUpdate && (await freeToLoad()) });
if (updates) shareUpdates(updates);

const NEVER: Phase = { at: 'off' };
const nothing = () => () => {};
export function useUpdate() {
  const phase = useSyncExternalStore(updates?.subscribe ?? nothing, updates?.get ?? (() => NEVER));
  const w = words(phase, { version: VERSION, phone });
  return { phase, ...w, act: w.does && updates ? updates[w.does] : null };
}

/** Looks for a newer Zenith a moment after the start, then every six hours. The phone says so once; the desktop's sidebar shows it. */
export function UpdateWatch() {
  const loaded = useSettingsLoaded();
  useEffect(() => {
    if (!updates || !loaded) return;
    let told = '';
    const look = async () => {
      await updates.look();
      const p = updates.get();
      if (!phone || (p.at !== 'found' && p.at !== 'ready') || told === p.found.version) return;
      told = p.found.version;
      showSnack({ message: `Zenith ${told} is ${p.at === 'ready' ? 'ready to install' : 'out'}. You find it in Settings.`, ms: 7000 });
    };
    const first = setTimeout(look, FIRST_LOOK);
    const again = setInterval(look, AGAIN);
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [loaded]);
  return null;
}
