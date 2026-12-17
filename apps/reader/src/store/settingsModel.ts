import type { ThemeName } from '../ui/theme/themes';

// Every Reader setting, its defaults, and how saved values are read back.
// Pure (no storage), so tests run it; settings.ts keeps it on the phone.

export type GlassStyle = 'glass' | 'frost' | 'solid';
export type ReduceMotion = 'system' | 'on' | 'off';

export type MangaMode = 'strip' | 'pages';
export type PagesDirection = 'rtl' | 'ltr';

export interface Settings {
  theme: ThemeName;
  glass: GlassStyle;
  reduceMotion: ReduceMotion;
  /** Titles marked 18+ (ecchi, smut…). Off by default, kept on this phone only. */
  adultTitles: boolean;
  /** How chapters read: one long strip (manhwa) or page by page (manga). */
  mangaMode: MangaMode;
  pagesDirection: PagesDirection;
  /** How a title's chapters are listed. */
  chapterOrder: 'newest' | 'oldest';
}

export type SettingsPatch = Partial<Settings>;

const THEMES: ThemeName[] = ['zenith', 'velvet', 'noir'];

export const DEFAULT_SETTINGS: Settings = {
  theme: 'zenith',
  glass: 'glass',
  reduceMotion: 'system',
  adultTitles: false,
  mangaMode: 'strip',
  pagesDirection: 'rtl',
  chapterOrder: 'newest',
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T,>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);

/** Saved settings (JSON text or an object, maybe from an older version) → complete settings. */
export function mergeSettings(saved: unknown): Settings {
  let raw: unknown = saved;
  if (typeof saved === 'string') {
    try {
      raw = JSON.parse(saved);
    } catch {
      raw = null;
    }
  }
  if (!isObj(raw)) return structuredClone(DEFAULT_SETTINGS);
  const d = DEFAULT_SETTINGS;
  return {
    theme: oneOf(raw.theme, THEMES, d.theme),
    glass: oneOf(raw.glass, ['glass', 'frost', 'solid'] as const, d.glass),
    reduceMotion: oneOf(raw.reduceMotion, ['system', 'on', 'off'] as const, d.reduceMotion),
    adultTitles: typeof raw.adultTitles === 'boolean' ? raw.adultTitles : d.adultTitles,
    mangaMode: oneOf(raw.mangaMode, ['strip', 'pages'] as const, d.mangaMode),
    pagesDirection: oneOf(raw.pagesDirection, ['rtl', 'ltr'] as const, d.pagesDirection),
    chapterOrder: oneOf(raw.chapterOrder, ['newest', 'oldest'] as const, d.chapterOrder),
  };
}

export function patchSettings(current: Settings, patch: SettingsPatch): Settings {
  return { ...current, ...patch };
}
