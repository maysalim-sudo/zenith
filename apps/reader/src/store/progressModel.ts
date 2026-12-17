// Where you are in each title. Pure, so tests run it; progress.ts keeps it on the phone.

export interface TitleProgress {
  chapterUrl: string;
  chapterName: string;
  page: number;
  readChapters: string[];
  at: number;
}
export type Progress = Record<string, TitleProgress>;

export function readProgress(saved: unknown): Progress {
  let raw = saved;
  if (typeof saved === 'string') {
    try {
      raw = JSON.parse(saved);
    } catch {
      return {};
    }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Progress = {};
  for (const [url, p] of Object.entries(raw as Record<string, unknown>)) {
    const v = p as Partial<TitleProgress>;
    if (typeof v?.chapterUrl === 'string' && typeof v.chapterName === 'string' && typeof v.page === 'number' && Array.isArray(v.readChapters) && typeof v.at === 'number')
      out[url] = { chapterUrl: v.chapterUrl, chapterName: v.chapterName, page: v.page, readChapters: v.readChapters.filter((c) => typeof c === 'string'), at: v.at };
  }
  return out;
}

export function setPage(p: Progress, titleUrl: string, chapter: { url: string; name: string }, page: number, now: number): Progress {
  const prev = p[titleUrl];
  return { ...p, [titleUrl]: { chapterUrl: chapter.url, chapterName: chapter.name, page, readChapters: prev?.readChapters ?? [], at: now } };
}

export function markRead(p: Progress, titleUrl: string, chapterUrl: string): Progress {
  const prev = p[titleUrl];
  if (!prev) return p;
  if (prev.readChapters.includes(chapterUrl)) return p;
  return { ...p, [titleUrl]: { ...prev, readChapters: [...prev.readChapters, chapterUrl] } };
}
