import { useSyncExternalStore } from 'react';
import type { SourceId } from '../../sources/types.ts';

// Cloudflare checks passed without bothering Salim: a hidden in-app browser (HiddenPass) loads a
// blocked site, one at a time. Most checks pass by themselves and the cookie is shared with the
// app's requests. A site still on its check after a while "needs you": Search shows a one-line
// notice and the visible check screen takes over when he asks. Never retried in a hidden loop.

export type PassStatus = 'idle' | 'passing' | 'open' | 'needs-you';

interface Job {
  site: SourceId;
  done: (passed: boolean) => void;
}

let queue: Job[] = [];
let statuses: Partial<Record<SourceId, PassStatus>> = {};
const running = new Map<SourceId, Promise<boolean>>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function setStatus(site: SourceId, s: PassStatus) {
  statuses = { ...statuses, [site]: s };
  notify();
}

export function passStatus(site: SourceId): PassStatus {
  return statuses[site] ?? 'idle';
}

/** Tries a hidden pass for a blocked site. A site that needs a tick resolves false straight away. */
export function backgroundPass(site: SourceId): Promise<boolean> {
  const already = running.get(site);
  if (already) return already;
  if (passStatus(site) === 'needs-you') return Promise.resolve(false);
  setStatus(site, 'passing');
  const p = new Promise<boolean>((resolve) => {
    queue = [...queue, { site, done: resolve }];
    notify();
  });
  running.set(site, p);
  void p.finally(() => running.delete(site));
  return p;
}

/** The hidden browser is done with the site in front: passed, or still on the check. */
export function finishBackground(passed: boolean) {
  const [first, ...rest] = queue;
  if (!first) return;
  queue = rest;
  setStatus(first.site, passed ? 'open' : 'needs-you');
  first.done(passed);
}

/** After the visible check screen: the site is open, or still needs a tick. */
export function markPassed(site: SourceId, passed: boolean) {
  setStatus(site, passed ? 'open' : 'needs-you');
}

export const currentBackground = (): SourceId | null => queue[0]?.site ?? null;

/** For tests. */
export function resetBackground() {
  queue = [];
  statuses = {};
  running.clear();
  notify();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useBackgroundSite = () => useSyncExternalStore(subscribe, currentBackground, currentBackground);
const allStatuses = () => statuses;
export const usePassStatuses = () => useSyncExternalStore(subscribe, allStatuses, allStatuses);
