import { useSyncExternalStore } from 'react';

// Whether the search window (Ctrl K) is open. Palette.tsx, in the shell, draws it.

/** `add`: what's picked goes into Tonight, and the window stays open for more. */
export type PaletteMode = 'all' | 'add';

let open: PaletteMode | null = null;
const listeners = new Set<() => void>();
const set = (next: PaletteMode | null) => {
  if (next === open) return;
  open = next;
  listeners.forEach((l) => l());
};

export const openPalette = (mode: PaletteMode = 'all') => set(mode);
export const closePalette = () => set(null);
export const paletteOpen = () => open !== null;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const snapshot = () => open;
export const usePalette = () => useSyncExternalStore(subscribe, snapshot, snapshot);
