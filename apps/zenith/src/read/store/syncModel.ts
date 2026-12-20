import type { MangaImport } from '@zenith/api/lib/manga';
import { readLibrary, type SavedTitle } from './libraryModel.ts';
import { readProgress, type Progress, type TitleProgress } from './progressModel.ts';

// How the manga on the phone follows the Zenith account. Pure, so tests run it; sync.ts does the
// sending. The phone keeps its copy (instant, offline); every change goes into an outbox, one entry
// per title (latest wins), until the account has it. A sync takes the account's copy and lays
// whatever is still unsent on top, so changes from other devices arrive and nothing unsent is lost.

export type Change =
  | { kind: 'title'; key: string; title: SavedTitle | null }
  | { kind: 'progress'; key: string; entry: TitleProgress | null };

export interface MangaCopy {
  library: SavedTitle[];
  progress: Progress;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function titleChanges(before: SavedTitle[], after: SavedTitle[]): Change[] {
  const was = new Map(before.map((s) => [s.url, s]));
  const now = new Map(after.map((s) => [s.url, s]));
  const out: Change[] = [];
  for (const [url, s] of now) if (!same(was.get(url), s)) out.push({ kind: 'title', key: url, title: s });
  for (const url of was.keys()) if (!now.has(url)) out.push({ kind: 'title', key: url, title: null });
  return out;
}

export function progressChanges(before: Progress, after: Progress): Change[] {
  const out: Change[] = [];
  for (const [url, e] of Object.entries(after)) if (!same(before[url], e)) out.push({ kind: 'progress', key: url, entry: e });
  for (const url of Object.keys(before)) if (!(url in after)) out.push({ kind: 'progress', key: url, entry: null });
  return out;
}

/** Adds changes to the outbox: one entry per kind and title, the latest at the end. */
export function queue(outbox: Change[], changes: Change[]): Change[] {
  if (!changes.length) return outbox;
  const replaced = new Set(changes.map((c) => `${c.kind}|${c.key}`));
  return [...outbox.filter((c) => !replaced.has(`${c.kind}|${c.key}`)), ...changes];
}

/** The account's copy with the unsent changes on top. */
export function rebase(account: MangaCopy, outbox: Change[]): MangaCopy {
  let library = account.library;
  const progress: Progress = { ...account.progress };
  for (const c of outbox) {
    if (c.kind === 'title') {
      const rest = library.filter((s) => s.url !== c.key);
      library = c.title ? [...rest, c.title] : rest;
    } else if (c.entry) progress[c.key] = c.entry;
    else delete progress[c.key];
  }
  return { library: [...library].sort((a, b) => b.savedAt - a.savedAt), progress };
}

/** The account's manga in the phone's shapes; titles from sites this app doesn't know are left out. */
export function fromAccount(data: MangaImport): MangaCopy {
  const record: Record<string, Omit<MangaImport['progress'][number], 'titleUrl'>> = {};
  for (const { titleUrl, ...rest } of data.progress) record[titleUrl] = rest;
  return { library: readLibrary(data.titles), progress: readProgress(record) };
}

/**
 * The account's copy plus guest manga that couldn't be moved into it yet (shown until it is):
 * titles the account doesn't have, and guest progress that's newer.
 */
export function withGuest(account: MangaCopy, guest: MangaCopy): MangaCopy {
  const have = new Set(account.library.map((s) => s.url));
  const library = [...account.library, ...guest.library.filter((s) => !have.has(s.url))].sort((a, b) => b.savedAt - a.savedAt);
  const progress: Progress = { ...account.progress };
  for (const [url, e] of Object.entries(guest.progress)) if (!progress[url] || progress[url].at < e.at) progress[url] = e;
  return { library, progress };
}
