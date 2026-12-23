import { readFilter, sameFilter, type BrowseFilter } from '../lib/browse.ts';
import { QUALITY_PREFS, type QualityPref } from '../player/quality.ts';

// Watch's own settings (from Zenith Streaming): Browse rows, the player, adult titles in Browse.
// Theme, glass, poster colour and motion are Zenith's settings; the list's sort is Library's.
// Pure (no storage), so tests run it; settings.ts keeps it on the phone.

export type HomeRowId = 'continue' | 'picks' | 'trending' | 'airing' | 'popularTv' | 'popularMovies' | 'anime' | 'myList';
/** A Browse filter pinned to Home: its row is `pin:<id>`. */
export interface PinnedRow {
  id: string;
  filter: BrowseFilter;
}
export type HomeRowKey = HomeRowId | `pin:${string}`;
export const MAX_PINNED = 12;
export const pinKey = (id: string): HomeRowKey => `pin:${id}`;

export type HeroMode = 'continue' | 'pick' | 'hidden';
export type ResumeMode = 'continue' | 'ask';
export type SubtitleSize = 'S' | 'M' | 'L' | 'XL';
export type SubtitleColour = 'white' | 'yellow' | 'teal' | 'pink';
export type PictureFit = 'fit' | 'fill' | 'stretch';
export const COUNTDOWNS = [0, 5, 10, 15] as const;
export const SKIP_LENGTHS = [5, 10, 15, 30] as const;
export const SUBTITLE_SIZES: readonly SubtitleSize[] = ['S', 'M', 'L', 'XL'];
export const SUBTITLE_COLOURS: readonly SubtitleColour[] = ['white', 'yellow', 'teal', 'pink'];
export const FITS: readonly PictureFit[] = ['fit', 'fill', 'stretch'];
export const BOOSTS = [1, 1.5, 2] as const;

export interface Settings {
  home: { rows: HomeRowKey[]; hidden: HomeRowKey[]; hero: HeroMode; pinned: PinnedRow[] };
  player: {
    gestures: boolean;
    autoplayNext: boolean;
    subtitleLanguage: string | null;
    resume: ResumeMode;
    quality: QualityPref;
    /** Seconds before the next episode starts by itself; 0 = straight away. */
    countdown: (typeof COUNTDOWNS)[number];
    /** Seconds the ± buttons, double-taps and arrow keys skip. */
    skipSeconds: (typeof SKIP_LENGTHS)[number];
    skipIntro: boolean;
    /** Keep volume and speed between videos. */
    remember: boolean;
    remembered: { volume: number; rate: number } | null;
    subtitleSize: SubtitleSize;
    subtitleColour: SubtitleColour;
    subtitleBox: boolean;
    subtitleRaise: boolean;
    fit: PictureFit;
    /** Volume boost (Linux desktop's own video only). */
    boost: (typeof BOOSTS)[number];
  };
  /** Titles TMDB marks adult (like hentai) in Search, Browse and pinned rows. Off by default, kept on this phone only. */
  adultTitles: boolean;
}

export type SettingsPatch = Partial<Omit<Settings, 'home' | 'player'>> & {
  home?: Partial<Settings['home']>;
  player?: Partial<Settings['player']>;
};

export const HOME_ROWS: HomeRowId[] = ['continue', 'picks', 'trending', 'airing', 'popularTv', 'popularMovies', 'anime', 'myList'];

export const DEFAULT_SETTINGS: Settings = {
  home: { rows: [...HOME_ROWS], hidden: ['myList'], hero: 'pick', pinned: [] },
  player: {
    gestures: true,
    autoplayNext: true,
    subtitleLanguage: null,
    resume: 'continue',
    quality: 'auto',
    countdown: 10,
    skipSeconds: 10,
    skipIntro: true,
    remember: true,
    remembered: null,
    subtitleSize: 'M',
    subtitleColour: 'white',
    subtitleBox: true,
    subtitleRaise: false,
    fit: 'fit',
    boost: 1,
  },
  adultTitles: false,
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T,>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
const within = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(v, min), max) : null);

function rememberedOf(v: unknown): Settings['player']['remembered'] {
  if (!isObj(v)) return null;
  const volume = within(v.volume, 0, 1);
  const rate = within(v.rate, 0.25, 4);
  return volume === null || rate === null ? null : { volume, rate };
}

function rowList(v: unknown, fill: boolean, pins: string[]): HomeRowKey[] {
  const ok = (id: unknown): id is HomeRowKey => HOME_ROWS.includes(id as HomeRowId) || (typeof id === 'string' && pins.includes(id));
  const known = Array.isArray(v) ? v.filter(ok) : [];
  const unique = [...new Set(known)];
  if (!fill) return unique;
  // Built-in rows a saved list lacks go at the end; pinned rows it lacks too.
  return [...unique, ...HOME_ROWS.filter((id) => !unique.includes(id)), ...(pins as HomeRowKey[]).filter((id) => !unique.includes(id))];
}

function pinnedList(v: unknown): PinnedRow[] {
  if (!Array.isArray(v)) return [];
  const out: PinnedRow[] = [];
  for (const p of v) {
    if (out.length >= MAX_PINNED || typeof p !== 'object' || p === null) continue;
    const { id, filter } = p as Record<string, unknown>;
    const f = readFilter(filter);
    if (typeof id === 'string' && /^[a-z0-9-]{1,40}$/.test(id) && f && !out.some((o) => o.id === id)) out.push({ id, filter: f });
  }
  return out;
}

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
  const home = isObj(raw.home) ? raw.home : {};
  const player = isObj(raw.player) ? raw.player : {};
  const lang = player.subtitleLanguage;
  const pinned = pinnedList(home.pinned);
  const pins = pinned.map((p) => pinKey(p.id));
  return {
    home: {
      rows: home.rows === undefined ? [...d.home.rows, ...pins] : rowList(home.rows, true, pins),
      hidden: home.hidden === undefined ? [...d.home.hidden] : rowList(home.hidden, false, pins),
      hero: oneOf(home.hero, ['continue', 'pick', 'hidden'] as const, d.home.hero),
      pinned,
    },
    player: {
      gestures: bool(player.gestures, d.player.gestures),
      autoplayNext: bool(player.autoplayNext, d.player.autoplayNext),
      subtitleLanguage: typeof lang === 'string' && lang.length <= 16 ? lang : null,
      resume: oneOf(player.resume, ['continue', 'ask'] as const, d.player.resume),
      quality: oneOf(player.quality, QUALITY_PREFS, d.player.quality),
      countdown: oneOf(player.countdown, COUNTDOWNS, d.player.countdown),
      skipSeconds: oneOf(player.skipSeconds, SKIP_LENGTHS, d.player.skipSeconds),
      skipIntro: bool(player.skipIntro, d.player.skipIntro),
      remember: bool(player.remember, d.player.remember),
      remembered: rememberedOf(player.remembered),
      subtitleSize: oneOf(player.subtitleSize, SUBTITLE_SIZES, d.player.subtitleSize),
      subtitleColour: oneOf(player.subtitleColour, SUBTITLE_COLOURS, d.player.subtitleColour),
      subtitleBox: bool(player.subtitleBox, d.player.subtitleBox),
      subtitleRaise: bool(player.subtitleRaise, d.player.subtitleRaise),
      fit: oneOf(player.fit, FITS, d.player.fit),
      boost: oneOf(player.boost, BOOSTS, d.player.boost),
    },
    adultTitles: bool(raw.adultTitles, d.adultTitles),
  };
}

export function patchSettings(current: Settings, patch: SettingsPatch): Settings {
  return {
    ...current,
    ...patch,
    home: { ...current.home, ...patch.home },
    player: { ...current.player, ...patch.player },
  };
}

/** Pin a Browse filter to Home: a new row at the top of the list, shown. Null when it's already pinned or the list is full. */
export function pinFilter(current: Settings, filter: BrowseFilter, id: string): SettingsPatch | null {
  const { home } = current;
  if (home.pinned.length >= MAX_PINNED || home.pinned.some((p) => sameFilter(p.filter, filter))) return null;
  const key = pinKey(id);
  return { home: { pinned: [...home.pinned, { id, filter }], rows: [key, ...home.rows] } };
}

/** Take a pinned row off Home completely. */
export function unpinRow(current: Settings, id: string): SettingsPatch {
  const key = pinKey(id);
  const { home } = current;
  return {
    home: {
      pinned: home.pinned.filter((p) => p.id !== id),
      rows: home.rows.filter((r) => r !== key),
      hidden: home.hidden.filter((r) => r !== key),
    },
  };
}

