import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { reloads } from '@/lib/reloads';
import { DEFAULT_SETTINGS, mergeSettings, patchSettings, type Settings, type SettingsPatch } from './settingsModel';

export * from './settingsModel';

// Watch's settings, kept on the phone. Saved values arrive a moment after
// start; until then the defaults apply.

const KEY = 'zenith-watch:settings';

let current: Settings = structuredClone(DEFAULT_SETTINGS);
let loaded = false;
const listeners = new Set<() => void>();
const loadedListeners = new Set<() => void>();

const saved = reloads(
  () => AsyncStorage.getItem(KEY),
  (value) => {
    if (value) current = mergeSettings(value);
    listeners.forEach((l) => l());
  }
);
/** Reads them again: another window of the desktop app changed them. */
export const reloadWatchSettings = saved.reload;

saved.reload().finally(() => {
  loaded = true;
  listeners.forEach((l) => l());
  loadedListeners.forEach((l) => l());
});

export function getWatchSettings(): Settings {
  return current;
}

export function setWatchSettings(patch: SettingsPatch) {
  current = patchSettings(current, patch);
  saved.changed();
  AsyncStorage.setItem(KEY, JSON.stringify(current)).catch(() => {});
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function useWatchSettings(): Settings {
  return useSyncExternalStore(subscribe, getWatchSettings, getWatchSettings);
}

const subscribeLoaded = (l: () => void) => {
  loadedListeners.add(l);
  return () => void loadedListeners.delete(l);
};

/** True once saved settings have been read (so the first frame uses the right theme). */
export function useWatchSettingsLoaded(): boolean {
  return useSyncExternalStore(subscribeLoaded, () => loaded, () => loaded);
}
