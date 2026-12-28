// Which titles are picked on a shelf, as in any desktop list: click, Ctrl, Shift, arrows. Pure, so tests run it.

export interface Selection {
  picked: string[];
  /** Where the keys go on from. */
  focus: string | null;
  /** Where Shift picks from. */
  anchor: string | null;
}

export const NOTHING: Selection = { picked: [], focus: null, anchor: null };
export const one = (key: string): Selection => ({ picked: [key], focus: key, anchor: key });
export const all = (keys: string[]): Selection => ({ picked: keys, focus: keys[0] ?? null, anchor: keys[0] ?? null });

function upTo(s: Selection, keys: string[], key: string): Selection {
  const from = keys.indexOf(s.anchor ?? s.focus ?? key);
  const to = keys.indexOf(key);
  const start = from < 0 ? to : from;
  return { picked: keys.slice(Math.min(start, to), Math.max(start, to) + 1), focus: key, anchor: keys[start] };
}

export function click(s: Selection, keys: string[], key: string, mod: { shift: boolean; ctrl: boolean }): Selection {
  if (mod.shift) return upTo(s, keys, key);
  if (!mod.ctrl) return one(key);
  const picked = s.picked.includes(key) ? s.picked.filter((k) => k !== key) : keys.filter((k) => k === key || s.picked.includes(k));
  return { picked, focus: key, anchor: key };
}

export type Dir = 'left' | 'right' | 'up' | 'down' | 'home' | 'end';

function target(i: number, count: number, dir: Dir, columns: number): number {
  const last = count - 1;
  switch (dir) {
    case 'left':
      return Math.max(0, i - 1);
    case 'right':
      return Math.min(last, i + 1);
    case 'home':
      return 0;
    case 'end':
      return last;
    case 'up':
      return i - columns >= 0 ? i - columns : i;
    case 'down':
      // Into a last row that's shorter: its last title.
      return Math.floor(i / columns) < Math.floor(last / columns) ? Math.min(last, i + columns) : i;
  }
}

export function move(s: Selection, keys: string[], dir: Dir, columns: number, shift: boolean): Selection {
  if (!keys.length) return s;
  const i = s.focus === null ? -1 : keys.indexOf(s.focus);
  const key = keys[i < 0 ? (dir === 'end' ? keys.length - 1 : 0) : target(i, keys.length, dir, columns)];
  return shift && i >= 0 ? upTo(s, keys, key) : one(key);
}

/** The shelf changed from `before` to `after`: what left it is no longer picked. */
export function keep(s: Selection, before: string[], after: string[]): Selection {
  const there = new Set(after);
  const gone = (k: string | null) => k !== null && !there.has(k);
  if (!s.picked.some(gone) && !gone(s.focus) && !gone(s.anchor)) return s;
  const i = s.focus === null ? -1 : before.indexOf(s.focus);
  const neighbour = gone(s.focus) ? ([...before.slice(i + 1), ...before.slice(0, Math.max(0, i)).reverse()].find((k) => there.has(k)) ?? null) : s.focus;
  const picked = s.picked.filter((k) => there.has(k));
  if (picked.length) return { picked, focus: neighbour, anchor: gone(s.anchor) ? neighbour : s.anchor };
  return neighbour === null ? NOTHING : one(neighbour);
}
