import type { Track } from './types';

// Linux desktop: the subtitles of Zenith's own video (ownVideo.web.ts). The server's files (SRT or
// WebVTT) are read here and shown as the video's own text tracks. These are the pure parts.

export interface Cue {
  start: number;
  end: number;
  text: string;
}

const MAX_CUES = 20000;
const TIME = /^(?:(\d+):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})$/;
const ARROW = /^\s*(\S+)\s+-->\s+(\S+)/;

function seconds(t: string): number | null {
  const m = TIME.exec(t);
  if (!m) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0')) / 1000;
}

/** Keeps what a video's text track can show (<i>, <b>, <u>); drops other tags and {\an8}-style codes. */
function cleanText(lines: string[]): string {
  return lines
    .join('\n')
    .replace(/\{\\[^}]*\}/g, '')
    .replace(/<(?!\/?[ibu]>)[^>]*>/gi, '')
    .trim();
}

/** The cues of an SRT or WebVTT file; blocks that make no sense are skipped. */
export function parseCues(file: string): Cue[] {
  const cues: Cue[] = [];
  const blocks = file.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split(/\n\s*\n/);
  for (const block of blocks) {
    if (cues.length >= MAX_CUES) break;
    const lines = block.split('\n');
    const at = lines.findIndex((l) => ARROW.test(l));
    // The time line comes first, or after a number (SRT) or a name (WebVTT).
    if (at < 0 || at > 1) continue;
    const [, from, to] = ARROW.exec(lines[at])!;
    const start = seconds(from);
    const end = seconds(to);
    if (start === null || end === null || end <= start) continue;
    const text = cleanText(lines.slice(at + 1));
    if (text) cues.push({ start, end, text });
  }
  return cues;
}

/** Old (pre-UTF-8) encodings by language, for subtitle files that aren't UTF-8. */
const OLD_ENCODINGS: [RegExp, string][] = [
  [/arab|عرب|^ar\b|persian|farsi|urdu/i, 'windows-1256'],
  [/russ|рус|ukrain|bulgar|serbian|^(ru|uk|bg|sr)\b/i, 'windows-1251'],
  [/greek|ελλ|^el\b/i, 'windows-1253'],
  [/turk|türk|^tr\b/i, 'windows-1254'],
  [/hebrew|עבר|^he\b/i, 'windows-1255'],
  [/polish|polski|czech|češ|hungar|magyar|roman|croat|slovak|sloven|^(pl|cs|hu|ro|hr|sk|sl)\b/i, 'windows-1250'],
];

/** A subtitle file's text: UTF-8 (or UTF-16 with its mark), else the old encoding its language used. */
export function decodeSubtitle(bytes: Uint8Array, language: string): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    const old = OLD_ENCODINGS.find(([test]) => test.test(language.trim()))?.[1] ?? 'windows-1252';
    return new TextDecoder(old).decode(bytes);
  }
}

/** What the report needs from one of the video's text tracks. */
export interface TrackSnapshot {
  kind: string;
  label: string;
  language: string;
  mode: string;
}

/** The video's subtitle tracks as the player screen sees them (as frame.js reports a server's). */
export function trackList(tracks: TrackSnapshot[]): { list: Track[]; showing: number } {
  const list: Track[] = [];
  let showing = -1;
  for (const t of tracks) {
    if (list.length >= 50) break;
    if (t.kind !== 'subtitles' && t.kind !== 'captions') continue;
    if (t.mode === 'showing') showing = list.length;
    const track: Track = { label: (t.label || t.language || `Track ${list.length + 1}`).slice(0, 80) };
    if (t.language) track.language = t.language.slice(0, 16);
    list.push(track);
  }
  return { list, showing };
}
