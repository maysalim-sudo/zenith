import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo, useSyncExternalStore } from 'react';
import { libraryNow, useLibrary } from '@zenith/api/data/library';
import { useSession } from '@zenith/api/store/session';
import * as model from './model';
import type { TonightItem } from './model';

// The plan for the evening, kept on this computer once per person until it's cleared.

const personNow = () => useSession.getState().user?.id ?? 'guest';
const keyOf = (person: string) => `zenith-desktop:tonight:${person}`;

let person = personNow();
let list: TonightItem[] = [];
/** Changed here before the saved plan had arrived: what was saved must not come back over it. */
let touched = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

async function reload(): Promise<void> {
  const mine = person;
  touched = false;
  const saved = await AsyncStorage.getItem(keyOf(mine)).catch(() => null);
  if (mine !== person || touched) return;
  list = model.readTonight(saved);
  notify();
}
let ready = reload();

useSession.subscribe(() => {
  if (personNow() === person) return;
  person = personNow();
  list = [];
  notify();
  ready = reload();
});

/** What you've seen since goes for good with the next change; until then Undo brings it back. */
const now = () => model.takeWatched(list, libraryNow());

function set(next: TonightItem[]) {
  list = next;
  touched = true;
  AsyncStorage.setItem(keyOf(person), JSON.stringify(next)).catch(() => {});
  notify();
}

export const tonight = {
  now,
  add: (item: TonightItem) => set(model.add(now(), item)),
  drop: (id: string) => set(model.drop(now(), id)),
  moveTo: (id: string, index: number) => set(model.moveTo(now(), id, index)),
  clear: () => set([]),
  /** Puts a whole plan back (Undo). */
  put: set,
  /** Reads it again from this computer: another window changed it. */
  reload,
  /** When the saved plan is there. */
  ready: () => ready,
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const snapshot = () => list;

export function useTonight(): TonightItem[] {
  const saved = useSyncExternalStore(subscribe, snapshot, snapshot);
  const { data } = useLibrary();
  return useMemo(() => model.takeWatched(saved, data ?? []), [saved, data]);
}
