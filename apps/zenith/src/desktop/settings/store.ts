import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { reloads } from '@/lib/reloads';
import { DEFAULT_DESKTOP, mergeDesktopSettings, type DesktopSettings } from './model';

export * from './model';

// The desktop's settings, kept on this computer. Saved values arrive a moment after start.

const KEY = 'zenith-desktop:settings';

let current: DesktopSettings = DEFAULT_DESKTOP;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

const saved = reloads(
  () => AsyncStorage.getItem(KEY),
  (value) => {
    if (value) current = mergeDesktopSettings(value);
    notify();
  }
);
/** Reads them again from the device (at start, and when another window changed them). */
export const reloadDesktopSettings = saved.reload;
void reloadDesktopSettings();

export const getDesktopSettings = () => current;

export function setDesktopSettings(patch: Partial<DesktopSettings>) {
  current = mergeDesktopSettings(JSON.stringify({ ...current, ...patch }));
  saved.changed();
  AsyncStorage.setItem(KEY, JSON.stringify(current)).catch(() => {});
  notify();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useDesktopSettings = (): DesktopSettings => useSyncExternalStore(subscribe, getDesktopSettings, getDesktopSettings);
