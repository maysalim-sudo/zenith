/** Seconds left before the next episode starts (8 by default); 0 from the end on. */
export const nextCountdown = (endedAt: number, now: number, ms = 8000): number => Math.ceil(Math.max(0, endedAt + ms - now) / 1000);

/**
 * Where a video goes once it's there; null: it stays where it is. A saved place in the last 30 s
 * counts as finished. `exact`: the second was asked for (it comes from another window).
 */
export function startAt(o: { at: number | undefined; duration: number; time: number; exact: boolean }): number | null {
  if (!o.at || o.at <= 0 || Math.abs(o.time - o.at) < 5) return null;
  if (o.exact) return Math.min(o.at, o.duration - 2);
  return o.at < o.duration - 30 ? o.at : null;
}

/** After the jump to `to`: is the video back at the beginning (vidlink does that once), so it needs telling again? `waited`: ms since the last jump. */
export const slipped = (o: { to: number; time: number; tries: number; waited: number }): boolean => o.to > 10 && o.time < 5 && o.tries < 5 && o.waited >= 500;
