// Pictures the desktop app fetched, by address: each once, however many places show it, and the
// ones used last kept ready. Pure, so tests run it.

interface Entry {
  url: string | null;
  size: number;
  /** How many places show it now. */
  held: number;
  ready: Promise<string>;
}

export interface Held {
  ready: Promise<string>;
  release: () => void;
}

interface Kit<B> {
  /** Bytes of pictures kept; those on screen always stay. */
  limit: number;
  open: (picture: B) => string;
  close: (url: string) => void;
}

export function pictureStore<B extends { size: number }>({ limit, open, close }: Kit<B>) {
  // Oldest use first.
  const all = new Map<string, Entry>();

  const tidy = () => {
    let total = 0;
    for (const e of all.values()) total += e.size;
    for (const [uri, e] of all) {
      if (total <= limit) return;
      if (e.held || e.url === null) continue;
      all.delete(uri);
      close(e.url);
      total -= e.size;
    }
  };

  const start = (uri: string, load: () => Promise<B>): Entry => {
    const entry: Entry = { url: null, size: 0, held: 0, ready: Promise.resolve('') };
    entry.ready = load().then(
      (picture) => {
        entry.url = open(picture);
        entry.size = picture.size;
        tidy();
        return entry.url;
      },
      (e) => {
        all.delete(uri);
        throw e;
      }
    );
    // Whoever asked hears of it; nobody left asking isn't an error.
    entry.ready.catch(() => {});
    return entry;
  };

  return {
    peek: (uri: string): string | null => all.get(uri)?.url ?? null,
    hold(uri: string, load: () => Promise<B>): Held {
      const entry = all.get(uri) ?? start(uri, load);
      all.delete(uri);
      all.set(uri, entry);
      entry.held++;
      let on = true;
      return {
        ready: entry.ready,
        release: () => {
          if (!on) return;
          on = false;
          entry.held--;
          tidy();
        },
      };
    },
  };
}
