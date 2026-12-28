import { useSyncExternalStore } from 'react';

// Lights off: everything round the picture goes dark, the window's own bars too (Shell.tsx).

let off = false;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const snapshot = () => off;

export function setLightsOff(v: boolean) {
  if (off === v) return;
  off = v;
  listeners.forEach((l) => l());
}
export const useLightsOff = () => useSyncExternalStore(subscribe, snapshot, snapshot);
