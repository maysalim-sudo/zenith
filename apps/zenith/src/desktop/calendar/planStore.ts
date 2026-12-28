import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useLibrary, useUpNext } from '@zenith/api/data/library';
import { itemKey } from '@zenith/api/lib/format';
import type { LibraryItem } from '@zenith/api/lib/types';
import { useSession } from '@zenith/api/store/session';
import { localToday } from '@/home/continue';
import { reloads } from '@/lib/reloads';
import { usePendingRemovals } from '@/store/pendingRemoval';
import { tonight } from '../tonight/store';
import { useMinute } from '../tonight/useMinute';
import { due, readPlans, type Mine, type Plans, type State } from './plans';

// The plans for the days after today, kept on this computer once per person. Today's is Tonight's.

const personNow = () => useSession.getState().user?.id ?? 'guest';
const keyOf = (person: string) => `zenith-desktop:plans:${person}`;

let person = personNow();
let plans: Plans = {};
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

const stored = reloads(
  () => AsyncStorage.getItem(keyOf(person)),
  (raw) => {
    plans = readPlans(raw);
    notify();
  }
);
let ready = stored.reload();

useSession.subscribe(() => {
  if (personNow() === person) return;
  person = personNow();
  plans = {};
  notify();
  ready = stored.reload();
});

function set(next: Plans) {
  if (next === plans) return;
  plans = next;
  stored.changed();
  AsyncStorage.setItem(keyOf(person), JSON.stringify(next)).catch(() => {});
  notify();
}

/** Tonight and the days after it, as one. */
export const planned = {
  now: (): State => ({ plans, tonight: tonight.now() }),
  put(next: State) {
    set(next.plans);
    tonight.put(next.tonight);
  },
  /** Reads them again from this computer: another window changed them. */
  reload: stored.reload,
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const snapshot = () => plans;
export const usePlans = () => useSyncExternalStore(subscribe, snapshot, snapshot);

/** Your titles, without the ones just taken out. `known`: both answers are there. */
export function useMine(): { mine: Mine; owned: LibraryItem[]; known: boolean } {
  const library = useLibrary();
  const upNext = useUpNext();
  const hidden = usePendingRemovals();
  const owned = useMemo(() => (library.data ?? []).filter((i) => !hidden.has(itemKey(i.mediaType, i.tmdbId))), [library.data, hidden]);
  const mine = useMemo<Mine>(() => {
    const items = new Map(owned.map((i) => [itemKey(i.mediaType, i.tmdbId), i]));
    const entries = [...(upNext.data?.watching ?? []), ...(upNext.data?.waiting ?? [])].filter((e) => items.has(itemKey('tv', e.show.tmdbId)));
    return { items, entries: new Map(entries.map((e) => [e.show.tmdbId, e])) };
  }, [owned, upNext.data]);
  return { mine, owned, known: !!library.data && !!upNext.data };
}

/** In the first window, whichever page is open: what was planned for a day goes into Tonight when it comes. */
export function MovePlans() {
  useMinute();
  const today = localToday();
  const all = usePlans();
  const { mine, known } = useMine();
  const waiting = known && Object.keys(all).some((d) => d <= today);
  useEffect(() => {
    if (!waiting) return;
    const whose = person;
    // Both saved lists first: an empty one here would be written over the one on the computer.
    void Promise.all([ready, tonight.ready()]).then(() => {
      if (whose !== person) return;
      const next = due(planned.now(), mine, today);
      if (next) planned.put(next);
    });
  }, [waiting, mine, today]);
  return null;
}
