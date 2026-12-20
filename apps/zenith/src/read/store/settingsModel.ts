import { DEFAULT_SOURCES, SITES } from '../sources/sites.ts';
import type { SourceId } from '../sources/types.ts';

// The reading settings (Read tab), their defaults, and how saved values are read back.
// Theme, glass and motion are Zenith's own settings.
// Pure (no storage), so tests run it; settings.ts keeps it on the phone.

export type MangaMode = 'strip' | 'pages';
export type PagesDirection = 'rtl' | 'ltr';

export interface ReadingSettings {
  /** Titles marked 18+ (ecchi, smut…). Off by default, kept on this phone only. */
  adultTitles: boolean;
  /** How chapters read: one long strip (manhwa) or page by page (manga). */
  mangaMode: MangaMode;
  pagesDirection: PagesDirection;
  /** How a title's chapters are listed. */
  chapterOrder: 'newest' | 'oldest';
  /** The sites Search asks, switched on in Settings → Sources. */
  sources: SourceId[];
}

export type ReadingSettingsPatch = Partial<ReadingSettings>;

export const DEFAULT_READING_SETTINGS: ReadingSettings = {
  adultTitles: false,
  mangaMode: 'strip',
  pagesDirection: 'rtl',
  chapterOrder: 'newest',
  sources: DEFAULT_SOURCES,
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T,>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);

/** Saved settings (JSON text or an object, maybe from an older version) → complete settings. */
export function mergeReadingSettings(saved: unknown): ReadingSettings {
  let raw: unknown = saved;
  if (typeof saved === 'string') {
    try {
      raw = JSON.parse(saved);
    } catch {
      raw = null;
    }
  }
  if (!isObj(raw)) return structuredClone(DEFAULT_READING_SETTINGS);
  const d = DEFAULT_READING_SETTINGS;
  return {
    adultTitles: typeof raw.adultTitles === 'boolean' ? raw.adultTitles : d.adultTitles,
    mangaMode: oneOf(raw.mangaMode, ['strip', 'pages'] as const, d.mangaMode),
    pagesDirection: oneOf(raw.pagesDirection, ['rtl', 'ltr'] as const, d.pagesDirection),
    chapterOrder: oneOf(raw.chapterOrder, ['newest', 'oldest'] as const, d.chapterOrder),
    sources: readSources(raw.sources),
  };
}

export function patchReadingSettings(current: ReadingSettings, patch: ReadingSettingsPatch): ReadingSettings {
  return { ...current, ...patch };
}

function readSources(v: unknown): SourceId[] {
  if (!Array.isArray(v)) return [...DEFAULT_SOURCES];
  const known = SITES.map((s) => s.id) as string[];
  const list = v.filter((x, i): x is SourceId => typeof x === 'string' && known.includes(x) && v.indexOf(x) === i);
  return list.length ? list : [...DEFAULT_SOURCES];
}
