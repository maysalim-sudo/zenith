// What may cross between the player's frames and the app. States come from
// the servers' pages (third-party code), commands from the app; both are
// checked here and only plain, bounded values get through. The wrapper page
// runs this same code (scripts/frame.mjs inlines it), and so do the tests.

import type { Cue, PlayerCommand, PlayerState, SubtitleStyle, Track } from './types';

const MAX_SECONDS = 86400;
const MAX_TRACKS = 50;
const LABEL_MAX = 80;
const LANGUAGE_MAX = 16;
const MAX_QUALITIES = 12;
const QUALITY = /^\d{3,4}p$/;
const MAX_CUES = 20000;
const CUE_TEXT_MAX = 500;
const FITS = ['fit', 'fill', 'stretch'] as const;
const GAINS = [1, 1.5, 2] as const;
const SIZES = ['S', 'M', 'L', 'XL'] as const;
const COLOURS = ['white', 'yellow', 'teal', 'pink'] as const;

function oneOf<T>(v: unknown, allowed: readonly T[]): v is T {
  return allowed.includes(v as T);
}

function checkStyle(v: unknown): SubtitleStyle | null {
  if (!isObject(v) || !oneOf(v.size, SIZES) || !oneOf(v.colour, COLOURS) || typeof v.box !== 'boolean' || typeof v.raise !== 'boolean') return null;
  return { size: v.size, colour: v.colour, box: v.box, raise: v.raise };
}

function checkCues(v: unknown): Cue[] | null {
  if (!Array.isArray(v) || v.length > MAX_CUES) return null;
  const cues: Cue[] = [];
  for (const c of v) {
    if (!isObject(c) || !inRange(c.start, 0, MAX_SECONDS) || !inRange(c.end, 0, MAX_SECONDS) || c.end <= c.start || typeof c.text !== 'string') return null;
    cues.push({ start: c.start, end: c.end, text: c.text.slice(0, CUE_TEXT_MAX) });
  }
  return cues;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function inRange(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
}

/** A command from the app, or null if it isn't one the player understands. */
export function checkCommand(input: unknown): PlayerCommand | null {
  if (!isObject(input)) return null;
  switch (input.action) {
    case 'play':
    case 'pause':
    case 'toggle':
    case 'report':
      return { action: input.action };
    case 'seek':
      return inRange(input.time, 0, MAX_SECONDS) ? { action: 'seek', time: input.time } : null;
    case 'seekBy':
      return inRange(input.delta, -3600, 3600) ? { action: 'seekBy', delta: input.delta } : null;
    case 'setRate':
      return inRange(input.rate, 0.25, 4) ? { action: 'setRate', rate: input.rate } : null;
    case 'setVolume':
      return inRange(input.volume, 0, 1) ? { action: 'setVolume', volume: input.volume } : null;
    case 'setMuted':
      return typeof input.muted === 'boolean' ? { action: 'setMuted', muted: input.muted } : null;
    case 'setTrack':
      return Number.isInteger(input.index) && inRange(input.index, -1, MAX_TRACKS) ? { action: 'setTrack', index: input.index } : null;
    case 'setQuality':
      return input.quality === 'auto' || (typeof input.quality === 'string' && QUALITY.test(input.quality)) ? { action: 'setQuality', quality: input.quality } : null;
    case 'clean':
      return typeof input.on === 'boolean' ? { action: 'clean', on: input.on } : null;
    case 'setFit':
      return oneOf(input.fit, FITS) ? { action: 'setFit', fit: input.fit } : null;
    case 'setBoost':
      return oneOf(input.gain, GAINS) ? { action: 'setBoost', gain: input.gain } : null;
    case 'setSubtitleStyle': {
      const style = checkStyle(input.style);
      return style ? { action: 'setSubtitleStyle', style } : null;
    }
    case 'setSubtitleDelay':
      return inRange(input.seconds, -10, 10) && Number.isInteger((input.seconds as number) * 2) ? { action: 'setSubtitleDelay', seconds: input.seconds } : null;
    case 'addSubtitles': {
      const cues = checkCues(input.cues);
      return cues && typeof input.label === 'string' ? { action: 'addSubtitles', label: input.label.slice(0, LABEL_MAX), cues } : null;
    }
    default:
      return null;
  }
}

/** A state from a player frame, cleaned, or null if anything about it is off. */
export function checkState(input: unknown): PlayerState | null {
  if (!isObject(input)) return null;
  const { event, playing, buffering, time, duration, buffered, rate, volume, muted, tracks, track, qualities, quality } = input;
  if (event !== 'state' && event !== 'ended') return null;
  if (typeof playing !== 'boolean' || typeof buffering !== 'boolean' || typeof muted !== 'boolean') return null;
  if (!inRange(time, 0, MAX_SECONDS) || !inRange(duration, 0, MAX_SECONDS) || !inRange(buffered, 0, MAX_SECONDS)) return null;
  if (!inRange(rate, 0.25, 4) || !inRange(volume, 0, 1)) return null;
  if (!Array.isArray(tracks) || tracks.length > MAX_TRACKS) return null;
  const cleanTracks: Track[] = [];
  for (const t of tracks) {
    if (!isObject(t) || typeof t.label !== 'string') return null;
    const clean: Track = { label: t.label.slice(0, LABEL_MAX) };
    if (typeof t.language === 'string' && t.language) clean.language = t.language.slice(0, LANGUAGE_MAX);
    cleanTracks.push(clean);
  }
  const showing = Number.isInteger(track) && (track as number) >= 0 && (track as number) < cleanTracks.length ? (track as number) : -1;
  // Qualities are extra: a frame that sends none (or odd ones) still plays, just without the menu.
  const cleanQualities = Array.isArray(qualities) && qualities.length <= MAX_QUALITIES ? qualities.filter((q): q is string => typeof q === 'string' && QUALITY.test(q)) : [];
  const picked = typeof quality === 'string' && cleanQualities.includes(quality) ? quality : 'auto';
  const state: PlayerState = { event, playing, buffering, time, duration, buffered, rate, volume, muted, tracks: cleanTracks, track: showing, qualities: cleanQualities, quality: picked };
  if (input.ownVideo === true) state.ownVideo = true;
  return state;
}

/** Where the wrapper page claims to be (bridge.ts's WRAPPER_BASE_URL). */
const WRAPPER_ORIGIN = 'https://localhost';
const MAX_MESSAGE = 32 * 1024;
const MAX_URL = 4096;

/** Where a server's video stream is, and the page that asked for it (its Referer). */
export interface StreamSource {
  url: string;
  referer: string;
}

const webAddress = (v: unknown): v is string => typeof v === 'string' && v.length <= MAX_URL && /^https?:\/\/[^\s]+$/i.test(v);

/**
 * A stream address a frame found (Linux desktop: Zenith hands it to VLC). Web addresses only, so
 * nothing a frame sends can turn into a VLC option or a local file.
 */
export function checkStream(input: unknown): StreamSource | null {
  if (!isObject(input) || !webAddress(input.url) || !webAddress(input.referer)) return null;
  return { url: input.url, referer: input.referer };
}

/** A subtitle file a frame found (Linux desktop: Zenith's own video shows it). */
export interface SubtitleSource {
  url: string;
  label: string;
  language?: string;
}

/** The subtitle files a frame found, with its address (the Referer their server expects). */
export interface SubtitleList {
  referer: string;
  list: SubtitleSource[];
}

/** A frame's subtitle list, cleaned: web addresses only, short labels, at most MAX_TRACKS. */
export function checkSubs(input: unknown): SubtitleList | null {
  if (!isObject(input) || !webAddress(input.referer) || !Array.isArray(input.list)) return null;
  const list: SubtitleSource[] = [];
  for (const s of input.list) {
    if (list.length >= MAX_TRACKS) break;
    if (!isObject(s) || !webAddress(s.url) || typeof s.label !== 'string') continue;
    const clean: SubtitleSource = { url: s.url, label: s.label.slice(0, LABEL_MAX) };
    if (typeof s.language === 'string' && s.language) clean.language = s.language.slice(0, LANGUAGE_MAX);
    list.push(clean);
  }
  return { referer: input.referer, list };
}

export type AppMessage =
  | { c: 'state'; p: PlayerState | null }
  | { c: 'problem' }
  | { c: 'load' }
  | { c: 'stream'; p: StreamSource }
  | { c: 'subs'; p: SubtitleList };

/**
 * A message reaching the app's WebView handler. On Android every frame can
 * call it (ads included), so only the wrapper page's own messages count, and
 * states are checked again.
 */
export function checkAppMessage(data: unknown, origin: unknown): AppMessage | null {
  if (typeof data !== 'string' || data.length > MAX_MESSAGE || typeof origin !== 'string') return null;
  let from: string;
  try {
    from = new URL(origin).origin;
  } catch {
    return null;
  }
  if (from !== WRAPPER_ORIGIN) return null;
  let message: unknown;
  try {
    message = JSON.parse(data);
  } catch {
    return null;
  }
  if (!isObject(message)) return null;
  if (message.c === 'problem') return { c: 'problem' };
  if (message.c === 'load') return { c: 'load' };
  if (message.c === 'stream') {
    const stream = checkStream(message.p);
    return stream ? { c: 'stream', p: stream } : null;
  }
  if (message.c === 'subs') {
    const subs = checkSubs(message.p);
    return subs ? { c: 'subs', p: subs } : null;
  }
  if (message.c !== 'state') return null;
  if (message.p === null) return { c: 'state', p: null };
  const state = checkState(message.p);
  return state ? { c: 'state', p: state } : null;
}
