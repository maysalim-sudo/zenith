import { useSyncExternalStore } from 'react';
import type { SourceId } from '../../sources/types.ts';
import { markPassed } from './backgroundPass.ts';

// Sites that answered with a Cloudflare check wait here, one at a time, for the
// in-app browser (CloudflarePass) to get past it. Each request resolves to
// whether it got through.

interface Request {
  site: SourceId;
  done: (passed: boolean) => void;
}

let queue: Request[] = [];
const waiting = new Map<SourceId, Promise<boolean>>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function requestPass(site: SourceId): Promise<boolean> {
  const already = waiting.get(site);
  if (already) return already;
  const p = new Promise<boolean>((resolve) => {
    queue = [...queue, { site, done: resolve }];
    notify();
  });
  waiting.set(site, p);
  p.finally(() => waiting.delete(site));
  return p;
}

/** The pass in front, as the browser finishes with it. */
export function finishPass(passed: boolean) {
  const [first, ...rest] = queue;
  if (!first) return;
  queue = rest;
  markPassed(first.site, passed);
  first.done(passed);
  notify();
}

const current = () => queue[0]?.site ?? null;
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const usePassRequest = () => useSyncExternalStore(subscribe, current, current);
