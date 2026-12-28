import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { useCalendar } from '@zenith/api/data/library';
import type { CalendarEpisode } from '@zenith/api/lib/types';
import { useSession } from '@zenith/api/store/session';
import { localToday } from '@/home/continue';
import { reloads } from '@/lib/reloads';
import { remember } from './weeks';

// The days the calendar has shown, kept on this computer for each person: the server sends only
// what comes.

const personNow = () => useSession.getState().user?.id ?? 'guest';
const keyOf = (person: string) => `zenith-desktop:calendar:${person}`;

let person = '';
let days: CalendarEpisode[] | null = null;
let ready: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function read(raw: string | null): CalendarEpisode[] {
  try {
    const list: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(list) ? list.filter((e): e is CalendarEpisode => typeof e?.tmdbId === 'number' && /^\d{4}-\d\d-\d\d$/.test(e.airDate)) : [];
  } catch {
    return [];
  }
}

const stored = reloads(
  () => AsyncStorage.getItem(keyOf(person)),
  (raw) => {
    days = read(raw);
    notify();
  }
);

/** Whose days these are; reads theirs when that changed. */
function mine() {
  if (person === personNow()) return;
  person = personNow();
  days = null;
  ready = stored.reload().then(() => {
    days ??= [];
  });
}

export const calendarDays = {
  /** Reads them again from this computer: another window changed them. */
  reload: stored.reload,
};

/** Adds what the server just sent to the days kept. */
async function keep(fresh: CalendarEpisode[]) {
  mine();
  const whose = person;
  await ready;
  if (whose !== person) return;
  const next = remember(days ?? [], fresh, localToday());
  if (JSON.stringify(next) === JSON.stringify(days)) return;
  days = next;
  stored.changed();
  AsyncStorage.setItem(keyOf(person), JSON.stringify(next)).catch(() => {});
  notify();
}

/** In the first window, whichever page is open: each answer of the server's is kept. */
export function KeepDays() {
  const { data } = useCalendar();
  useEffect(() => {
    if (data) void keep(data.episodes);
  }, [data]);
  return null;
}

const subscribe = (l: () => void) => {
  mine();
  listeners.add(l);
  return () => void listeners.delete(l);
};
const snapshot = () => (person === personNow() ? days : null);

/** Null: not read yet. */
export function useDaysKept(): CalendarEpisode[] | null {
  const who = useSession((s) => s.user?.id);
  useEffect(mine, [who]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
