// Manga on the Zenith account: the shapes the server keeps, and how Reader's local data is split
// into upload batches. Pure, so tests run it. The fields match Reader's own models
// (apps/reader/src/store/libraryModel.ts and progressModel.ts).

export type MangaShelf = 'reading' | 'planned' | 'onhold' | 'completed' | 'dropped';

export interface MangaTitleRef {
  source: string;
  url: string;
  name: string;
  cover: string | null;
  genres: string[];
}

/** A title on a shelf. */
export interface MangaTitle extends MangaTitleRef {
  shelf: MangaShelf;
  savedAt: number;
  /** How many chapters the title had when last looked at; more now means new chapters. */
  knownChapters: number;
}

/** Where you are in one title. `chapterUrl` is '' when chapters were only marked by hand. */
export interface MangaProgress {
  titleUrl: string;
  chapterUrl: string;
  chapterName: string;
  page: number;
  readChapters: string[];
  at: number;
  title?: MangaTitleRef;
}

/** Reader's progress as it keeps it on the phone: keyed by title URL. */
export type LocalProgress = Record<string, Omit<MangaProgress, 'titleUrl'>>;

export interface MangaImport {
  titles: MangaTitle[];
  progress: MangaProgress[];
}

/** The server takes at most this many titles and this many progress entries per upload. */
export const MAX_BATCH = 100;
/** Kept under the server's 1 MB body limit. */
export const MAX_BATCH_BYTES = 900_000;

export function toImport(library: MangaTitle[], progress: LocalProgress): MangaImport {
  return {
    titles: library,
    progress: Object.entries(progress).map(([titleUrl, p]) => {
      const { title, ...rest } = p;
      return title ? { titleUrl, ...rest, title } : { titleUrl, ...rest };
    }),
  };
}

/**
 * Splits an upload into batches the server accepts: at most MAX_BATCH of each kind and under
 * MAX_BATCH_BYTES each. An entry too big on its own goes alone (the server will refuse it).
 */
export function importBatches(all: MangaImport): MangaImport[] {
  const batches: MangaImport[] = [];
  let current: MangaImport = { titles: [], progress: [] };
  let bytes = 0;
  const flush = () => {
    if (current.titles.length || current.progress.length) batches.push(current);
    current = { titles: [], progress: [] };
    bytes = 0;
  };
  const items: (['titles', MangaTitle] | ['progress', MangaProgress])[] = [
    ...all.titles.map((t) => ['titles', t] as ['titles', MangaTitle]),
    ...all.progress.map((p) => ['progress', p] as ['progress', MangaProgress]),
  ];
  for (const [kind, item] of items) {
    const size = JSON.stringify(item).length + 1;
    if (current[kind].length >= MAX_BATCH || (bytes > 0 && bytes + size > MAX_BATCH_BYTES - 64)) flush();
    (current[kind] as unknown[]).push(item);
    bytes += size;
  }
  flush();
  return batches;
}
