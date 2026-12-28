import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { reloads } from '@/lib/reloads';

/**
 * A value kept on the phone once per person: `zenith-read:<name>:<guest|userId>`. `setScope` switches
 * to another person's copy (loading it); `set` is a change made here, `replace` one that came from
 * the account (not sent back).
 */
export function scopedPersisted<T>(name: string, initial: T, read: (saved: unknown) => T, onChange: (before: T, after: T) => void) {
  let scope = 'guest';
  let current = initial;
  let loading = Promise.resolve();
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  const keyOf = (s: string) => `zenith-read:${name}:${s}`;
  const save = () => AsyncStorage.setItem(keyOf(scope), JSON.stringify(current)).catch(() => {});

  const saved = reloads(
    async () => {
      const of = scope;
      return { of, value: await AsyncStorage.getItem(keyOf(of)) };
    },
    ({ of, value }) => {
      if (of !== scope) return;
      current = value ? read(value) : initial;
      notify();
    }
  );

  function setScope(next: string) {
    saved.changed();
    scope = next;
    current = initial;
    notify();
    loading = AsyncStorage.getItem(keyOf(next))
      .then((value) => {
        if (scope === next && value) current = read(value);
      })
      .catch(() => {})
      .finally(notify);
    return loading;
  }

  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };
  const get = () => current;
  return {
    get,
    loaded: () => loading,
    setScope,
    /** Reads this person's copy again: another window of the desktop app changed it. */
    reload: saved.reload,
    set(next: T) {
      saved.changed();
      const before = current;
      current = next;
      save();
      notify();
      onChange(before, next);
    },
    replace(next: T) {
      saved.changed();
      current = next;
      save();
      notify();
    },
    /** Another person's copy, without switching to it. */
    async peek(s: string): Promise<T> {
      const value = await AsyncStorage.getItem(keyOf(s)).catch(() => null);
      return value ? read(value) : initial;
    },
    forget: (s: string) => AsyncStorage.removeItem(keyOf(s)).catch(() => {}),
    use: () => useSyncExternalStore(subscribe, get, get),
  };
}
