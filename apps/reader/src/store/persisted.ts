import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/** A value kept on the phone under `key`, read back with `read`, shared by every screen. */
export function persisted<T>(key: string, initial: T, read: (saved: unknown) => T) {
  let current = initial;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  AsyncStorage.getItem(key)
    .then((saved) => {
      if (saved) current = read(saved);
    })
    .catch(() => {})
    .finally(notify);
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };
  const get = () => current;
  return {
    get,
    set(next: T) {
      current = next;
      AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
      notify();
    },
    use: () => useSyncExternalStore(subscribe, get, get),
  };
}
