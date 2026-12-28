import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWindow, Window } from '@tauri-apps/api/window';
import { router, type Href } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { queryClient } from '@zenith/api/data/library';
import { showSnack } from '@/store/snack';
import { isDesktopApp } from '@/ui/desktop';
import { windowLabel } from './label';
import { fullPath, pipPath, type PipSpot } from './pipPath';

// The small player: a window of its own over everything else. A server's page can't be carried from
// one window to another, so the video loads again at the same second; the one here stops first.

/** What the small window tells the one it came from (Rust says "closed", however it closes). */
interface Said {
  state: 'open' | 'back' | 'closed';
  /** Where it is, as an address (pipPath). */
  path: string;
  to?: string;
}

/** A browser tab has no windows of its own to open. */
export const hasPip = isDesktopApp;

/** Where the video that went from this window to the small one is; null: none is out. */
let away: string | null = null;
const listeners = new Set<() => void>();
const setAway = (path: string | null) => {
  away = path;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const snapshot = () => away;
export const useAway = () => useSyncExternalStore(subscribe, snapshot, snapshot);

export function openPip(spot: PipSpot) {
  const path = pipPath(spot, windowLabel);
  setAway(path);
  invoke('open_player', { path }).catch((e) => {
    setAway(null);
    showSnack({ message: `Couldn’t open the small window. ${e}`, tone: 'error', ms: 5000 });
  });
}

let answer: ReturnType<typeof setTimeout> | undefined;
/** Asks for the video back; if the small window doesn't answer, it's closed all the same. */
export function bringBack() {
  void emit('zenith:pip-back');
  clearTimeout(answer);
  answer = setTimeout(() => away && comeBack(away), 1500);
}

function comeBack(path: string) {
  clearTimeout(answer);
  setAway(null);
  void invoke('close_player');
  const open = globalThis.location.pathname.startsWith('/play/') ? router.replace : router.push;
  open(fullPath(path) as Href);
  void getCurrentWindow().unminimize();
  void getCurrentWindow().setFocus();
}

/** Of all windows only one plays: this one starts, the others stop. */
export const tellPlaying = () => void (isDesktopApp && emit('zenith:playing', windowLabel));
export function onOtherPlaying(stop: () => void) {
  if (!isDesktopApp) return () => {};
  const off = listen<string>('zenith:playing', (e) => e.payload !== windowLabel && stop());
  return () => void off.then((f) => f());
}

// The small window's own side.

/** `by`: the window it came from; if that's closed by now, the main one. */
export async function pipSays(state: 'open' | 'back', path: string, by: string) {
  const there = by === 'main' || (await Window.getByLabel(by));
  await emit('zenith:pip', { state, path, to: there ? by : 'main' } satisfies Said);
}
export const closePip = () => void invoke('close_player');
export function onBringBack(back: () => void) {
  const off = listen('zenith:pip-back', back);
  return () => void off.then((f) => f());
}

let started = false;
export function startPip() {
  if (!isDesktopApp || started || windowLabel === 'player') return;
  started = true;
  void listen<Said>('zenith:pip', ({ payload: p }) => {
    if (p.state === 'closed') {
      // Where it stopped is saved as it closes.
      setTimeout(() => void queryClient.invalidateQueries({ queryKey: ['positions'] }), 1500);
      if (away) setAway(null);
    } else if (p.to !== windowLabel) return;
    else if (p.state === 'back') comeBack(p.path);
    // One that arrives after it closed says nothing new.
    else if (away) setAway(p.path);
  });
}
