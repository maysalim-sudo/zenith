import type { PlayerState, Track } from './types';

// Linux desktop: WebKitGTK won't start a video inside a server's frame, so Zenith plays the found
// stream in a video element of its own (OwnStream in PlayerSurface.web.tsx) and reports it to the
// player screen exactly as a frame would. These are its pure parts.

const MAX_SECONDS = 86400;

/** What the report needs from the video element. */
export interface VideoSnapshot {
  paused: boolean;
  ended: boolean;
  readyState: number;
  currentTime: number;
  duration: number;
  /** End of the loaded stretch, in seconds. */
  bufferedEnd: number;
  playbackRate: number;
  volume: number;
  muted: boolean;
}

const seconds = (n: number) => (Number.isFinite(n) ? Math.min(Math.max(n, 0), MAX_SECONDS) : 0);
const clamp = (n: number, min: number, max: number) => (Number.isFinite(n) ? Math.min(Math.max(n, min), max) : min);

/** The video as a player report (the same shape and limits as a frame's, see protocol.ts). */
export function ownState(v: VideoSnapshot, qualities: string[], quality: string, tracks: { list: Track[]; showing: number } = { list: [], showing: -1 }): PlayerState {
  return {
    event: v.ended ? 'ended' : 'state',
    playing: !v.paused && !v.ended,
    // HAVE_FUTURE_DATA (3) or more means it can go on playing.
    buffering: !v.paused && v.readyState < 3,
    time: seconds(v.currentTime),
    duration: seconds(v.duration),
    buffered: seconds(v.bufferedEnd),
    rate: clamp(v.playbackRate, 0.25, 4),
    volume: clamp(v.volume, 0, 1),
    muted: v.muted,
    tracks: tracks.list,
    track: tracks.showing,
    qualities,
    quality: qualities.includes(quality) ? quality : 'auto',
    ownVideo: true,
  };
}

/** The stream's qualities by height ("1080p"), best first, each once. */
export function qualityList(heights: number[]): string[] {
  const real = heights.filter((h) => Number.isInteger(h) && h >= 100 && h <= 9999);
  return [...new Set(real)].sort((a, b) => b - a).map((h) => `${h}p`);
}

/** The stream level for a picked quality; -1 (automatic) for "auto" or one it doesn't have. */
export function levelFor(quality: string, heights: number[]): number {
  return heights.findIndex((h) => `${h}p` === quality);
}

/**
 * Where the page asks for a piece of the stream: Rust's `zstream:` proxy (src-tauri/src/stream.rs),
 * which sends the server's Referer. `convert` is Tauri's convertFileSrc.
 */
export function proxied(convert: (path: string, scheme: string) => string, url: string, referer: string): string {
  return `${convert(url, 'zstream')}?r=${encodeURIComponent(referer)}`;
}
