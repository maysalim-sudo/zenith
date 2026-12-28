import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { reloads } from '@/lib/reloads';
import { DEFAULT_READING_SETTINGS, mergeReadingSettings, patchReadingSettings, type ReadingSettings, type ReadingSettingsPatch } from './settingsModel';

export * from './settingsModel';

// The reading settings, kept on the phone. Saved values arrive a moment after
// start; until then the defaults apply.

const KEY = 'zenith-read:settings';

let current: ReadingSettings = structuredClone(DEFAULT_READING_SETTINGS);
let loaded = false;
const listeners = new Set<() => void>();
const loadedListeners = new Set<() => void>();

const saved = reloads(
  () => AsyncStorage.getItem(KEY),
  (value) => {
    if (value) current = mergeReadingSettings(value);
    listeners.forEach((l) => l());
  }
);
/** Reads them again: another window of the desktop app changed them. */
export const reloadReadingSettings = saved.reload;

saved.reload().finally(() => {
  loaded = true;
  listeners.forEach((l) => l());
  loadedListeners.forEach((l) => l());
});

export function getReadingSettings(): ReadingSettings {
  return current;
}

export function setReadingSettings(patch: ReadingSettingsPatch) {
  current = patchReadingSettings(current, patch);
  saved.changed();
  AsyncStorage.setItem(KEY, JSON.stringify(current)).catch(() => {});
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function useReadingSettings(): ReadingSettings {
  return useSyncExternalStore(subscribe, getReadingSettings, getReadingSettings);
}

const subscribeLoaded = (l: () => void) => {
  loadedListeners.add(l);
  return () => void loadedListeners.delete(l);
};

/** True once saved settings have been read (so the first frame uses the right theme). */
export function useReadingSettingsLoaded(): boolean {
  return useSyncExternalStore(subscribeLoaded, () => loaded, () => loaded);
}
