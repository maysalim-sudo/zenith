// What the player's frames and the app say to each other. The in-frame
// script (frame.js) reports PlayerState; the app sends PlayerCommand.
// protocol.ts checks both before they're used.

export interface Track {
  label: string;
  language?: string;
}

export interface PlayerState {
  /** 'state' for a normal report; 'ended' when the video reached its end. */
  event: 'state' | 'ended';
  playing: boolean;
  buffering: boolean;
  /** Seconds. */
  time: number;
  duration: number;
  /** How far ahead is loaded, in seconds. */
  buffered: number;
  rate: number;
  volume: number;
  muted: boolean;
  tracks: Track[];
  /** The showing subtitle track, or -1 for none. */
  track: number;
  /** Qualities the server's player can switch between, best first ("1080p"); empty when it can't. */
  qualities: string[];
  /** The one picked, or "auto" when the server's player chooses. */
  quality: string;
  /** Set when Zenith's own video plays (Linux desktop), which can do more (volume boost). */
  ownVideo?: true;
}

/** One subtitle line and when it shows, in seconds. */
export interface Cue {
  start: number;
  end: number;
  text: string;
}

export interface SubtitleStyle {
  size: 'S' | 'M' | 'L' | 'XL';
  colour: 'white' | 'yellow' | 'teal' | 'pink';
  /** A dark box behind the text. */
  box: boolean;
  /** Higher up, clear of the control bar. */
  raise: boolean;
}

export type PlayerCommand =
  | { action: 'play' | 'pause' | 'toggle' | 'report' }
  | { action: 'seek'; time: number }
  | { action: 'seekBy'; delta: number }
  | { action: 'setRate'; rate: number }
  | { action: 'setVolume'; volume: number }
  | { action: 'setMuted'; muted: boolean }
  | { action: 'setTrack'; index: number }
  | { action: 'setQuality'; quality: string }
  | { action: 'clean'; on: boolean }
  | { action: 'setFit'; fit: 'fit' | 'fill' | 'stretch' }
  | { action: 'setBoost'; gain: 1 | 1.5 | 2 }
  | { action: 'setSubtitleStyle'; style: SubtitleStyle }
  /** Moves every subtitle line by this many seconds from where the file put it (−10…10, half seconds). */
  | { action: 'setSubtitleDelay'; seconds: number }
  /** A subtitle file the viewer opened, added as a track. */
  | { action: 'addSubtitles'; label: string; cues: Cue[] };

export interface PlayableMedia {
  type: 'movie' | 'tv';
  id: number;
  title: string;
  posterPath?: string | null;
  backdropPath?: string | null;
  imdbId?: string | null;
  season?: number;
  episode?: number;
  episodeTitle?: string | null;
  /** TMDB's runtime in minutes (an episode's usual length for shows): spots a server's wrong video. */
  runtime?: number | null;
}

export interface PlayerHandle {
  pickServer(index: number): void;
  /** Loads the current server again. */
  reload(): void;
  toggleServerControls(): void;
  command(command: PlayerCommand): void;
}
