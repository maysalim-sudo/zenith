import type { MediaType } from '@zenith/api/lib/types';
import type { EpisodeRef } from '../../watch/lib/playLabel.ts';
import { timeOf, type TonightItem } from '../tonight/model.ts';

// The watching page's rules: what comes next, when it ends, and how big the picture is. Pure, so
// tests run it.

/** What's playing, by the id it has on Tonight. */
export const idOf = (type: MediaType, id: number, season?: number, episode?: number) => (type === 'tv' ? `tv:${id}:${season}:${episode}` : `movie:${id}`);

export const afterThis = (tonight: TonightItem[], current: string) => tonight.filter((i) => i.id !== current);

export type Next = { kind: 'tonight'; item: TonightItem } | { kind: 'episode'; episode: EpisodeRef };

/** Started from Tonight, the evening goes on in its order and stops when it's done; else the next episode. */
export function whatsNext(o: { tonight: TonightItem[]; current: string; nextEpisode: EpisodeRef | null; fromTonight: boolean }): Next | null {
  if (!o.fromTonight) return o.nextEpisode ? { kind: 'episode', episode: o.nextEpisode } : null;
  const item = afterThis(o.tonight, o.current)[0];
  return item ? { kind: 'tonight', item } : null;
}

const plus = (now: Date, minutes: number) => timeOf(new Date(now.getTime() + minutes * 60_000));

/** `left`: minutes of this one; `after`: minutes of what follows by itself. */
export const endsLine = (o: { now: Date; left: number; after: number }) =>
  o.after ? `Ends at ${plus(o.now, o.left + o.after)}, or ${plus(o.now, o.left)} if you stop here` : `Ends at ${plus(o.now, o.left)}`;

export function minutesLeft(o: { time: number; duration: number; rate: number }): number | null {
  if (!(o.duration > 0)) return null;
  return Math.ceil(Math.max(0, o.duration - o.time) / (o.rate || 1) / 60);
}

/** Under the picture at least this much of the page shows: its title and buttons. */
const UNDER = 120;
const UNDER_THEATER = 72;

export interface Stage {
  /** Width of the column beside the picture. */
  dock: number;
  width: number;
  height: number;
}

export function stage(o: { width: number; height: number; dock: boolean; theater: boolean; full: boolean }): Stage {
  if (o.full) return { dock: 0, width: o.width, height: o.height };
  const dock = !o.dock || o.theater ? 0 : o.width < 1000 ? 280 : 360;
  const height = Math.min(Math.round(((o.width - dock) * 9) / 16), o.height - (o.theater ? UNDER_THEATER : UNDER));
  return { dock, width: Math.min(o.width - dock, Math.round((height * 16) / 9)), height };
}
