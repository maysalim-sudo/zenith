/**
 * Reads a saved copy again when another window changed it. A change made here while it was being
 * read is newer, so what was read is dropped; of two reads, the later one counts.
 */
export function reloads<T>(read: () => Promise<T>, take: (saved: T) => void) {
  let turn = 0;
  return {
    /** Call with every change made here. */
    changed: () => void turn++,
    async reload(): Promise<void> {
      const mine = ++turn;
      try {
        const saved = await read();
        if (mine === turn) take(saved);
      } catch {}
    },
  };
}
