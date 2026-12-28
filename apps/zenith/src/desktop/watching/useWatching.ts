import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useMovie, useSeason, useTv } from '@zenith/api/data/catalog';
import type { MediaType, MovieDetails, TvDetails } from '@zenith/api/lib/types';
import { episodeAfter } from '@/watch/lib/playLabel';
import type { PlayerState } from '@/watch/player/types';
import { epName } from '../library/view';
import type { TonightItem } from '../tonight/model';
import { useTonight } from '../tonight/store';
import { tellPlaying } from '../windows/pip';
import { secondsNow, type PipSpot } from '../windows/pipPath';
import { afterThis, idOf, whatsNext } from './model';

type Params = { type: string; id: string; season?: string; episode?: string; from?: string; at?: string };

/** What plays in this window, how far it is, and what comes next: for the page and the small window. */
export function useWatching() {
  const p = useLocalSearchParams<Params>();
  const type: MediaType = p.type === 'movie' ? 'movie' : 'tv';
  const id = Number(p.id);
  const season = type === 'tv' ? Math.max(0, Number(p.season ?? 1) || 0) : undefined;
  const episode = type === 'tv' ? Math.max(1, Number(p.episode) || 1) : undefined;
  const fromTonight = p.from === 'tonight';
  const current = idOf(type, id, season, episode);

  const tv = useTv(type === 'tv' ? id : 0);
  const film = useMovie(type === 'movie' ? id : 0);
  const show = type === 'tv' ? tv.data : undefined;
  const details = (type === 'tv' ? tv.data : film.data) as TvDetails | MovieDetails | undefined;
  const about = useSeason(id, season ?? 0, type === 'tv').data?.episodes.find((e) => e.episodeNumber === episode);

  // How far it is. The exact second is only needed when leaving; the page moves every few seconds.
  const exact = useRef({ id: current, time: 0, duration: 0 });
  const [far, setFar] = useState({ id: current, time: 0, duration: 0, rate: 1 });
  const playing = useRef(false);
  const heard = (s: PlayerState | null) => {
    // Of all windows only one plays.
    if (s?.playing && !playing.current) tellPlaying();
    playing.current = !!s?.playing;
    if (!s || !(s.duration > 0)) return;
    exact.current = { id: current, time: s.time, duration: s.duration };
    setFar((f) => (f.id === current && f.duration === s.duration && f.rate === s.rate && Math.abs(f.time - s.time) < 5 ? f : { id: current, time: s.time, duration: s.duration, rate: s.rate }));
  };
  useEffect(() => {
    playing.current = false;
  }, [current]);

  // `at` was for the one that was opened; the next one starts where you stopped in it.
  const asked = p.at !== undefined && Number.isFinite(Number(p.at)) ? Number(p.at) : undefined;
  const go = (o: { type: MediaType; id: number; season?: number; episode?: number; tonight?: boolean }) =>
    router.setParams({
      type: o.type,
      id: String(o.id),
      season: o.season === undefined ? undefined : String(o.season),
      episode: o.episode === undefined ? undefined : String(o.episode),
      from: o.tonight ? 'tonight' : undefined,
      at: undefined,
    } as unknown as Params);
  const playItem = (i: TonightItem) => go({ type: i.mediaType, id: i.tmdbId, season: i.season, episode: i.episode, tonight: true });

  const plan = useTonight();
  const rest = useMemo(() => afterThis(plan, current), [plan, current]);
  const nextEpisode = useMemo(() => (show && season && episode ? episodeAfter(show.seasons, { season, episode }, show.lastAired) : null), [show, season, episode]);
  const next = whatsNext({ tonight: plan, current, nextEpisode, fromTonight });
  const nextLabel = !next
    ? null
    : next.kind === 'episode'
      ? epName(next.episode)
      : [next.item.title, next.item.season !== undefined ? epName({ season: next.item.season, episode: next.item.episode! }) : null].filter(Boolean).join(' ');
  const goNext = () => next && (next.kind === 'tonight' ? playItem(next.item) : go({ type, id, ...next.episode }));

  const seconds = () => secondsNow({ time: exact.current.id === current ? exact.current.time : undefined, asked });
  const spot = (): PipSpot => ({ type, id, season, episode, seconds: seconds(), tonight: fromTonight });

  return { type, id, season, episode, fromTonight, current, show, details, about, far: far.id === current && far.duration ? far : null, heard, seconds, spot, asked, go, playItem, rest, next: next && nextLabel ? { label: nextLabel, go: goNext } : null };
}
