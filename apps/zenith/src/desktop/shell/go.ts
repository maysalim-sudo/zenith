import { router, useGlobalSearchParams, usePathname, type Href } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { isDialog, pageUnder } from './pages';
import { NO_VISITS, record, step, type Visit, type Visits } from './visits';

// Moving around on the desktop: the sidebar, Back and Forward all go through here.

interface Where {
  visits: Visits;
  /** A dialog is open: Back closes it. */
  dialog: boolean;
}
let where: Where = { visits: NO_VISITS, dialog: false };
const listeners = new Set<() => void>();
const set = (visits: Visits, dialog: boolean) => {
  if (visits === where.visits && dialog === where.dialog) return;
  where = { visits, dialog };
  listeners.forEach((l) => l());
};

/** The router shows another address (null: not somewhere to go back to, like a dialog). */
export function arrived(pathname: string, visit: Visit | null, depth?: number) {
  set(visit ? record(where.visits, visit, depth) : where.visits, isDialog(pathname));
}

function walk(by: -1 | 1) {
  // A dialog on top: Back closes it, and Forward does nothing.
  if (where.dialog) return void (by === -1 && (router.canGoBack() ? router.back() : router.replace('/')));
  const next = step(where.visits, by);
  if (!next) return;
  set(next.visits, false);
  if (next.move.how === 'back') router.back();
  else if (next.move.how === 'push') router.push(next.move.href as Href);
  else router.dismissTo(next.move.href as Href);
}

export const go = {
  back: () => walk(-1),
  forward: () => walk(1),
  /** One of the sidebar's pages: whatever is on top of the pages closes. */
  to: (href: string) => router.dismissTo(href as Href),
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
const snapshot = () => where;

/** The page on screen, also while a dialog is over it: the window around it stays as it was. */
export function usePage() {
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const { visits } = useSyncExternalStore(subscribe, snapshot, snapshot);
  return pageUnder(pathname, params, visits.list[visits.at]?.href);
}

export function useGo() {
  const { visits, dialog } = useSyncExternalStore(subscribe, snapshot, snapshot);
  return { ...go, canBack: dialog || visits.at > 0, canForward: !dialog && visits.at < visits.list.length - 1 };
}
