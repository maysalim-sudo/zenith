import AsyncStorage from '@react-native-async-storage/async-storage';
import { removeMangaProgress, removeMangaTitle, saveMangaProgress, saveMangaTitle } from '@zenith/api/data/manga';
import { reloads } from '@/lib/reloads';
import { ApiError } from '@zenith/api/lib/api';
import { queue, type Change } from './syncModel';

// Changes to the manga on the phone that the account doesn't have yet. Kept on the phone, so a
// change made offline is sent when the app is back online. Only signed-in people have one.

const WAIT_MS = 1500; // after the last change, so turning pages sends one update, not one per page
let user: string | null = null;
let outbox: Change[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;
let chain = Promise.resolve();

/** In the desktop app only the first window sends; the others leave theirs here for it. */
let sends = true;
export const setSends = (on: boolean) => void (sends = on);

const saved = reloads(
  async () => ({ of: user, value: user && (await AsyncStorage.getItem(keyOf(user))) }),
  ({ of, value }) => {
    if (of !== user) return;
    const list = value ? JSON.parse(value) : [];
    if (Array.isArray(list)) outbox = list;
    if (outbox.length) sendSoon();
  }
);
/** Reads it again: another window of the desktop app added to it, or sent some. */
export const reloadOutbox = saved.reload;

function sendSoon() {
  clearTimeout(timer);
  if (sends) timer = setTimeout(() => void flush(), WAIT_MS);
}

const keyOf = (u: string) => `zenith-read:outbox:${u}`;
const persist = (u: string, list: Change[]) => AsyncStorage.setItem(keyOf(u), JSON.stringify(list)).catch(() => {});

/** Switches to this person's outbox (null: a guest, nothing to send). */
export async function openOutbox(u: string | null) {
  user = u;
  saved.changed();
  outbox = [];
  clearTimeout(timer);
  if (!u) return;
  const value = await AsyncStorage.getItem(keyOf(u)).catch(() => null);
  if (user !== u || !value) return;
  try {
    const list = JSON.parse(value);
    if (Array.isArray(list)) outbox = list;
  } catch {}
}

export const pending = () => outbox;

export function track(changes: Change[]) {
  if (!user || !changes.length) return;
  outbox = queue(outbox, changes);
  saved.changed();
  persist(user, outbox);
  sendSoon();
}

function sendOne(c: Change) {
  if (c.kind === 'title') return c.title ? saveMangaTitle(c.title) : removeMangaTitle(c.key);
  return c.entry ? saveMangaProgress({ titleUrl: c.key, ...c.entry }) : removeMangaProgress(c.key);
}

/**
 * A change the server refused as wrong: sending it again won't help. Not: offline, signed out, busy,
 * or 404 (a server without manga yet, before it's updated), which all keep the change for later.
 */
const refused = (err: unknown) => err instanceof ApiError && err.status >= 400 && err.status < 500 && ![401, 404, 408, 429].includes(err.status);

async function send() {
  const me = user;
  while (me && user === me && outbox.length) {
    const c = outbox[0];
    try {
      await sendOne(c);
    } catch (err) {
      if (!refused(err)) return; // offline or the server is down: try again later
      console.warn(`[read] the account refused a ${c.kind} change: ${(err as Error).message}`);
    }
    if (user !== me) return;
    outbox = outbox.filter((x) => x !== c); // a newer change for the same title stays queued
    saved.changed();
    persist(me, outbox);
  }
}

/** Sends what's waiting, in order. Resolves when done or when it can't reach the account. */
export function flush() {
  clearTimeout(timer);
  if (!sends) return chain;
  chain = chain.then(send).catch(() => {});
  return chain;
}
