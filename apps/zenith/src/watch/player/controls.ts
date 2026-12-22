import type { Settings } from '../store/settingsModel';
import type { PlayerCommand, PlayerState, SubtitleStyle } from './types';

// The player's controls (gear menu, All settings, keys): the rules, kept pure so tests run them.
// frame.js can't import this file; it carries the same values (tests/watch-frame-commands.test.ts).

const SIZE_VH: Record<SubtitleStyle['size'], string> = { S: '3.5vh', M: '4.5vh', L: '5.5vh', XL: '7vh' };
// Subtitle ink, fixed whatever the theme (it sits on video), and compiled into frame.js, which can't reach the theme.
const COLOUR: Record<SubtitleStyle['colour'], string> = { white: '#FFFFFF', yellow: '#F6E05E', teal: '#4FD1C5', pink: '#FF8FB8' }; // raw-ok

/** The `::cue` rule for the subtitle look (the frame and the own video put it in a <style>). */
export function cueCss(s: SubtitleStyle): string {
  const back = s.box ? 'background-color: rgba(0,0,0,0.6) !important' : 'background-color: transparent !important; text-shadow: 0 0 4px #000, 0 0 2px #000 !important';
  // Servers' players often hide the video's own subtitle layer (they draw theirs): shown again.
  return (
    `video::-webkit-media-text-track-container { display: flex !important; visibility: visible !important; opacity: 1 !important;${s.raise ? ` transform: translateY(-${RAISE}) !important;` : ''} } ` +
    `video::cue { font-size: ${SIZE_VH[s.size]} !important; color: ${COLOUR[s.colour]} !important; ${back}; font-family: Inter, system-ui, sans-serif !important; visibility: visible !important; }`
  );
}

/** How far "Raise above the controls" lifts the subtitles, clear of the control bar. */
export const RAISE = '18%';

/** A line's times moved by `seconds` from the file's own (`original`), never before 0. */
export function shifted(original: { start: number; end: number }, seconds: number): { start: number; end: number } {
  return { start: Math.max(0, original.start + seconds), end: Math.max(0, original.end + seconds) };
}

export const INTRO_JUMP = 85;
const INTRO_FROM = 30;
const INTRO_UNTIL = 300;

/** The Skip intro pill: on episodes, from 0:30 to 5:00, until it's used. */
export function showSkipIntro(o: { isEpisode: boolean; time: number; used: boolean; enabled: boolean }): boolean {
  return o.enabled && o.isEpisode && !o.used && o.time >= INTRO_FROM && o.time <= INTRO_UNTIL;
}

export type SleepMode = 'off' | 'episode' | '30' | '60';
export interface Sleep {
  mode: SleepMode;
  startedAt: number;
}

/** Whether the sleep timer has run out ("after this episode" counts at the end, even with autoplay on). */
export function sleepDue(s: Sleep, now: number, ended: boolean): boolean {
  if (s.mode === 'off') return false;
  if (s.mode === 'episode') return ended;
  return now - s.startedAt >= Number(s.mode) * 60000;
}

export type KeyAction = 'toggle' | 'back' | 'forward' | 'volUp' | 'volDown' | 'fullscreen' | 'mute' | 'subtitle' | 'next' | 'close';
const KEYS: Record<string, KeyAction> = {
  ' ': 'toggle',
  ArrowLeft: 'back',
  ArrowRight: 'forward',
  ArrowUp: 'volUp',
  ArrowDown: 'volDown',
  f: 'fullscreen',
  m: 'mute',
  c: 'subtitle',
  n: 'next',
  Escape: 'close',
};

/** What a key does in the player; nothing while typing in a field. */
export function keyAction(e: { key: string; target: { tagName?: string; isContentEditable?: boolean } | null }): KeyAction | null {
  const tag = e.target?.tagName?.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return null;
  return KEYS[e.key] ?? KEYS[e.key.toLowerCase()] ?? null;
}

/** C: the next subtitle track, and off after the last. */
export function nextSubtitle(tracks: number, current: number): number {
  return current + 1 < tracks ? current + 1 : -1;
}

/** The remembered volume and speed, as commands for a player that just started. */
export function rememberedCommands(r: { volume: number; rate: number } | null): PlayerCommand[] {
  if (!r) return [];
  return [
    { action: 'setVolume', volume: r.volume },
    { action: 'setRate', rate: r.rate },
  ];
}

export type MenuKey = 'subtitles' | 'speed' | 'quality' | 'fit' | 'boost' | 'sleep' | 'server';
const FIT_LABEL = { fit: 'Fit', fill: 'Fill', stretch: 'Stretch' } as const;
export const SLEEP_LABEL: Record<SleepMode, string> = { off: 'Off', episode: 'After this episode', '30': '30 min', '60': '60 min' };

export const rateLabel = (rate: number) => (rate === 1 ? 'Normal' : `${rate}×`);
export const boostLabel = (gain: number) => (gain === 1 ? 'Off' : `${Math.round(gain * 100)} %`);

/** The gear menu's rows with their current values. Quality only when the server offers a choice; boost only on the own video. */
export function menuRows(o: { state: PlayerState | null; s: Settings['player']; server: string; sleep: SleepMode }): { key: MenuKey; value: string }[] {
  const { state, s } = o;
  const rows: { key: MenuKey; value: string }[] = [];
  const track = state && state.track >= 0 ? state.tracks[state.track] : undefined;
  rows.push({ key: 'subtitles', value: track ? track.label || track.language || 'On' : 'Off' });
  rows.push({ key: 'speed', value: rateLabel(state?.rate ?? 1) });
  if (state && state.qualities.length > 1) rows.push({ key: 'quality', value: state.quality === 'auto' ? 'Auto' : state.quality });
  rows.push({ key: 'fit', value: FIT_LABEL[s.fit] });
  if (state?.ownVideo) rows.push({ key: 'boost', value: boostLabel(s.boost) });
  rows.push({ key: 'sleep', value: SLEEP_LABEL[o.sleep] });
  rows.push({ key: 'server', value: o.server });
  return rows;
}
