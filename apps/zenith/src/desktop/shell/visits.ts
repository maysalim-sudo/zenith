// Where you've been, for Back and Forward. The router's own history can't do this: changing shelf
// stays on one route, and it doesn't count as somewhere new. Pure, so tests run it.

export interface Visit {
  href: string;
  /** Opened on top of a page (a title, the player), not one of the sidebar's pages. */
  over: boolean;
}

export interface Visits {
  list: Visit[];
  /** Which of them is on screen (-1: none yet). */
  at: number;
  /** What's really open, bottom first: a page, and the screens on top of it. */
  open: string[];
}

export type Move = { how: 'back' } | { how: 'navigate' | 'push'; href: string };

export const NO_VISITS: Visits = { list: [], at: -1, open: [] };
const MAX = 100;

/** The address on screen changed. `depth`: how many screens are open (worked out when not given). */
export function record(v: Visits, visit: Visit, depth?: number): Visits {
  const now = v.list[v.at];
  if (now?.href === visit.href) return v;
  const closedTo = v.open.lastIndexOf(visit.href, v.open.length - 2);
  if (now?.over && closedTo >= 0 && (depth === undefined || depth <= v.open.length)) {
    // Something on top closed by itself: that's a step back, not somewhere new.
    const open = v.open.slice(0, closedTo + 1);
    for (let at = v.at - 1; at >= 0; at--) if (v.list[at].href === visit.href) return { ...v, at, open };
  }
  if (now?.over && visit.over && depth === v.open.length) {
    // Swapped in place (the reader's next chapter).
    return { list: [...v.list.slice(0, v.at), visit], at: v.at, open: [...v.open.slice(0, -1), visit.href] };
  }
  const list = [...v.list.slice(0, v.at + 1), visit].slice(-MAX);
  return { list, at: list.length - 1, open: visit.over ? [...v.open, visit.href] : [visit.href] };
}

/** One step back or forward, and what the router must do for it; null when there's nowhere to go. */
export function step(v: Visits, by: -1 | 1): { visits: Visits; move: Move } | null {
  const at = v.at + by;
  const to = v.list[at];
  if (!to) return null;
  // Closing the top screen keeps the one under it as it was; anything else has to be opened again.
  if (by === -1 && v.list[v.at].over && v.open.length > 1 && v.open[v.open.length - 2] === to.href) {
    return { visits: { ...v, at, open: v.open.slice(0, -1) }, move: { how: 'back' } };
  }
  return {
    visits: { ...v, at, open: to.over ? [...v.open, to.href] : [to.href] },
    move: { how: to.over ? 'push' : 'navigate', href: to.href },
  };
}
