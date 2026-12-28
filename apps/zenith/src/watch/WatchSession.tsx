import { Button } from '@/components/Button';
import { ErrorState, Loading } from '@/components/States';
import { useCallback, useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { UpNextCard } from '@/watch/features/player/UpNextCard';
import { useMovie, useTv } from '@zenith/api/data/catalog';
import { useEntry } from '@zenith/api/data/library';
import { useCheckOff, useSavePosition } from '@/watch/data/playback';
import { positionFor, useTitlePositions } from '@zenith/api/data/positions';
import { shouldCheckOff } from '@/watch/lib/checkOff';
import { episodeAfter } from '@/watch/lib/playLabel';
import { episodeCode } from '@zenith/api/lib/format';
import type { MediaType } from '@zenith/api/lib/types';
import PlayerView, { type PlayerViewProps } from '@/watch/player/PlayerView';
import type { PlayerHandle, PlayerState } from '@/watch/player/types';
import { nextCountdown } from '@/watch/player/autoplay';
import { chrome } from '@/watch/player/chrome';
import { useWatchSettings } from '@/watch/store/settings';
import { Dialog } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

const SAVE_EVERY_MS = 10_000;

/**
 * One episode or film being watched, wherever the player is (full screen or on
 * the title page): resumes where you stopped, saves your place, checks it off
 * at 90 %, and offers the next episode.
 */
export function WatchSession({
  type,
  id,
  season,
  episode,
  from,
  autoplay,
  fullscreen,
  onFullscreenChange,
  onBack,
  onEpisode,
  onInfo,
  next: given,
  onState: heard,
  controls,
  onKey,
  playerRef,
}: {
  type: MediaType;
  id: number;
  season?: number;
  episode?: number;
  /** Start here instead of the saved place (0: start over). */
  from?: number;
  autoplay?: boolean;
  fullscreen: boolean;
  onFullscreenChange: (on: boolean) => void;
  onBack?: () => void;
  onEpisode: (season: number, episode: number) => void;
  onInfo?: PlayerViewProps['onInfo'];
  /** What comes after this one instead of the next episode; null: nothing. */
  next?: { label: string; go: () => void } | null;
  /** Every report from the player, after it was saved. */
  onState?: PlayerViewProps['onState'];
  controls?: PlayerViewProps['controls'];
  onKey?: PlayerViewProps['onKey'];
  playerRef?: Ref<PlayerHandle>;
}) {
  const t = useTheme();
  const { player: prefs } = useWatchSettings();
  const tv = useTv(type === 'tv' ? id : 0);
  const movie = useMovie(type === 'movie' ? id : 0);
  const query = type === 'tv' ? tv : movie;
  const details = query.data;
  const { data: entry, isSuccess: entryKnown } = useEntry(type, id);
  const positions = useTitlePositions(type, id);
  const savePosition = useSavePosition();
  const checkOff = useCheckOff();

  // How many episodes each season has: for "the next episode" across seasons.
  const seasonEpisodes = useMemo(() => {
    const out: Record<number, number> = {};
    for (const s of tv.data?.seasons ?? []) if (s.seasonNumber > 0) out[s.seasonNumber] = s.episodeCount;
    return out;
  }, [tv.data]);

  const own = useMemo(() => (type === 'tv' && season && episode ? episodeAfter(tv.data?.seasons ?? [], { season, episode }) : null), [type, season, episode, tv.data]);
  const next = given !== undefined ? given : own && { label: episodeCode(own.season, own.episode), go: () => onEpisode(own.season, own.episode) };

  // Where you are, saved every 10 s, on pause and when leaving.
  const last = useRef<{ time: number; duration: number; playing: boolean }>({ time: 0, duration: 0, playing: false });
  const lastSaved = useRef(0);
  const checked = useRef(false);
  const save = useCallback(() => {
    const { time, duration } = last.current;
    if (duration > 0) void savePosition({ tmdbId: id, mediaType: type, season, episode, seconds: time, duration });
    lastSaved.current = Date.now();
  }, [id, type, season, episode, savePosition]);

  useEffect(() => {
    checked.current = false;
    last.current = { time: 0, duration: 0, playing: false };
    return () => save(); // leaving this episode
  }, [id, season, episode, save]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s !== 'active' && save());
    return () => sub.remove();
  }, [save]);

  const [asking, setAsking] = useState<{ upTo: { season: number; episode: number }; answer: (yes: boolean) => void } | null>(null);
  const confirm = (upTo: { season: number; episode: number }) =>
    new Promise<boolean>((resolve) =>
      setAsking({
        upTo,
        answer: (yes) => {
          setAsking(null);
          resolve(yes);
        },
      })
    );

  const onState = (state: PlayerState | null) => {
    heard?.(state);
    if (!state || !(state.duration > 0)) return;
    const wasPlaying = last.current.playing;
    last.current = { time: state.time, duration: state.duration, playing: state.playing };
    if (Date.now() - lastSaved.current >= SAVE_EVERY_MS || (wasPlaying && !state.playing)) save();
    if (shouldCheckOff({ done: checked.current, entryKnown, time: state.time, duration: state.duration })) {
      checked.current = true;
      save();
      void checkOff(
        entry ?? null,
        id,
        type === 'tv' ? { type: 'tv', season: season!, episode: episode! } : { type: 'movie' },
        seasonEpisodes,
        confirm
      ).catch(() => {});
    }
  };

  // At the end: with "Play next episode" on, a countdown you can cancel; otherwise only the Next button.
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => setEndedAt(null), [id, season, episode]);
  useEffect(() => {
    if (endedAt === null) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [endedAt]);
  const secondsLeft = endedAt === null ? null : nextCountdown(endedAt, now || endedAt);
  useEffect(() => {
    if (secondsLeft === 0) goNext();
  }, [secondsLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  const goNext = () => {
    setEndedAt(null);
    if (!next) return;
    save();
    next.go();
  };

  const saved = positionFor(positions.data, type, id, season, episode)?.seconds;
  // With Resume set to "Ask me", a saved spot past the first half-minute gets a question first.
  const [resumeChoice, setResumeChoice] = useState<{ key: string; from: number } | null>(null);
  const mediaKey = `${type}-${id}-${season}-${episode}`;
  const asksResume = from === undefined && prefs.resume === 'ask' && !!saved && saved > 30 && resumeChoice?.key !== mediaKey;
  const resumeAt = from ?? (resumeChoice?.key === mediaKey ? resumeChoice.from : saved);
  // Wait for the saved position so playback starts in the right place.
  const ready = !!details && !positions.isLoading && !asksResume;

  return (
    <View style={styles.fill}>
      {ready && details ? (
        <PlayerView
          ref={playerRef}
          key={`${type}-${id}-${season}-${episode}`}
          media={{
            type,
            id,
            title: details.title,
            posterPath: details.posterPath,
            backdropPath: details.backdropPath,
            imdbId: details.imdbId ?? null,
            season,
            episode,
            episodeTitle: type === 'tv' ? episodeCode(season!, episode!) : null,
            runtime: details.runtime,
          }}
          resumeAt={resumeAt}
          exact={from !== undefined}
          autoplay={autoplay}
          fullscreen={fullscreen}
          onFullscreenChange={onFullscreenChange}
          onBack={onBack}
          onInfo={onInfo}
          controls={controls}
          onKey={onKey}
          onState={onState}
          onEnded={() => next && (prefs.autoplayNext ? setEndedAt(Date.now()) : undefined)}
          onNext={next ? goNext : undefined}
        />
      ) : query.isError ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8 }}>
          <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />
          {onBack ? <Button label="Back" variant="secondary" onPress={onBack} /> : null}
        </View>
      ) : (
        <Loading style={{ flex: 1 }} />
      )}
      {secondsLeft !== null && secondsLeft > 0 && next ? (
        <UpNextCard
          code={next.label}
          seconds={secondsLeft}
          onPlay={goNext}
          onCancel={() => setEndedAt(null)}
        />
      ) : null}
      <Dialog
        visible={asksResume}
        title={`Continue from ${formatClock(saved ?? 0)}?`}
        body={details ? `${details.title}${type === 'tv' ? ` · ${episodeCode(season!, episode!)}` : ''}` : undefined}
        yes="Continue"
        no="Start over"
        onAnswer={(yes) => setResumeChoice({ key: mediaKey, from: yes ? (saved ?? 0) : 0 })}
      />
      <Dialog
        visible={!!asking}
        title={asking ? `Mark everything up to ${episodeCode(asking.upTo.season, asking.upTo.episode)} as watched?` : ''}
        body="You skipped ahead. Zenith will check off every episode before this one too."
        yes="Mark them watched"
        no="Not now"
        onAnswer={(yes) => asking?.answer(yes)}
      />
    </View>
  );
}

function formatClock(seconds: number) {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
