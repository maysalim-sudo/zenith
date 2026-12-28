import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { reloads } from '@/lib/reloads';
import { addRecent, NO_FILTERS, type SearchFilters, type SearchKind } from '@/lib/searchFilters';

// The Search screen remembers the tab, the filters and the last searches, on this device.

interface Prefs {
  kind: SearchKind;
  filters: SearchFilters;
  recent: string[];
}

const KEY = 'zenith-search';
let cache: Prefs = { kind: 'all', filters: NO_FILTERS, recent: [] };
const listeners = new Set<(p: Prefs) => void>();
const stored = reloads(
  () => AsyncStorage.getItem(KEY),
  (raw) => {
    if (!raw) return;
    const saved = JSON.parse(raw) as Partial<Prefs>;
    cache = { kind: saved.kind ?? 'all', filters: { ...NO_FILTERS, ...saved.filters }, recent: saved.recent ?? [] };
    listeners.forEach((l) => l(cache));
  }
);
/** Reads them again: another window of the desktop app changed them. */
export const reloadSearchPrefs = stored.reload;
const loaded = stored.reload();

function set(patch: Partial<Prefs>) {
  cache = { ...cache, ...patch };
  stored.changed();
  listeners.forEach((l) => l(cache));
  void AsyncStorage.setItem(KEY, JSON.stringify(cache)).catch(() => {});
}

export function useSearchPrefs() {
  const [prefs, setPrefs] = useState(cache);
  useEffect(() => {
    listeners.add(setPrefs);
    void loaded.then(() => setPrefs(cache));
    return () => {
      listeners.delete(setPrefs);
    };
  }, []);
  return {
    ...prefs,
    setKind: (kind: SearchKind) => set({ kind }),
    setFilters: (patch: Partial<SearchFilters>) => set({ filters: { ...cache.filters, ...patch } }),
    resetFilters: () => set({ filters: NO_FILTERS }),
    remember: (text: string) => set({ recent: addRecent(cache.recent, text) }),
    clearRecent: () => set({ recent: [] }),
  };
}
