import type { ThemeName } from '../ui/theme/themes';

// Every Reader setting, its defaults, and how saved values are read back.
// Pure (no storage), so tests run it; settings.ts keeps it on the phone.

export type GlassStyle = 'glass' | 'frost' | 'solid';
export type ReduceMotion = 'system' | 'on' | 'off';

export interface Settings {
  theme: ThemeName;
  glass: GlassStyle;
  reduceMotion: ReduceMotion;
}

export type SettingsPatch = Partial<Settings>;

const THEMES: ThemeName[] = ['zenith', 'velvet', 'noir'];

export const DEFAULT_SETTINGS: Settings = {
  theme: 'zenith',
  glass: 'glass',
  reduceMotion: 'system',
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
  };
}

export function patchSettings(current: Settings, patch: SettingsPatch): Settings {
  return { ...current, ...patch };
}
