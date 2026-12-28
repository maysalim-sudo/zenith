import { useSyncExternalStore } from 'react';
import type { MenuItem } from './items';

// The one menu that can be open. Menu.tsx, in the shell, draws it.

export interface OpenMenu {
  id: number;
  items: MenuItem[];
  at: { x: number; y: number };
  width: number;
  onPick: (id: string) => void;
}

let open: OpenMenu | null = null;
let count = 0;
const listeners = new Set<() => void>();
const set = (next: OpenMenu | null) => {
  open = next;
  listeners.forEach((l) => l());
};

export const MENU_WIDTH = 262;

export function openMenu(items: MenuItem[], at: { x: number; y: number }, onPick: (id: string) => void, width = MENU_WIDTH) {
  if (items.length) set({ id: ++count, items, at, width, onPick });
}
export const closeMenu = () => set(null);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const snapshot = () => open;
export const useOpenMenu = () => useSyncExternalStore(subscribe, snapshot, snapshot);
