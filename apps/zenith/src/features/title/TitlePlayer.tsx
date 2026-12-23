import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Poster } from '@/components/Poster';
import { openTitle } from '@/components/PosterCard';
import { Text } from '@/components/Text';
import { Switch } from '@/ui/kit/Switch';
import { makeStyles, useTheme } from '@/ui/theme';
import { WatchSession } from '@/watch/WatchSession';
import { chrome } from '@/watch/player/chrome';
import { lastServerIndex, rememberServer } from '@/watch/player/lastServer';
import { SERVERS } from '@/watch/player/servers';
import type { PlayerHandle } from '@/watch/player/types';
import { nextToPlay, playLabel } from '@/watch/lib/playLabel';
import { useSeason } from '@zenith/api/data/catalog';
import { positionFor, useTitlePositions } from '@zenith/api/data/positions';
import { episodeCode, poster } from '@zenith/api/lib/format';
import type { LibraryItem, MediaType, MovieDetails, TvDetails } from '@zenith/api/lib/types';

const DESKTOP = Platform.OS === 'web';
/** Wide enough for the side column beside the player. */
const WIDE = 1100;
const SIDE = 320;
const MINI = { width: 380, height: 214 };

/** Position "fixed" is the desktop's (a browser's); React Native's type doesn't have it. */
const fixed = (s: object) => ({ position: 'fixed', ...s }) as unknown as ViewStyle;

/**
 * The player at the top of a title page: watch without leaving it. Theater mode,
 * a mini player while you scroll, lights off, reload and the servers sit under
 * it; a show's episodes (or what's similar to a film) sit beside it.
 */
export function TitlePlayer({ type, details, entry, scrolledPast, startSignal, scrollY, top }: { type: MediaType; details: TvDetails | MovieDetails; entry: LibraryItem | null; scrolledPast: boolean; startSignal: number; scrollY: SharedValue<number>; top: number }) {
  const t = useTheme();
  const styles = useStyles();
  const { width, height } = useWindowDimensions();
  const id = details.tmdbId;
  const tv = type === 'tv' ? (details as TvDetails) : null;
  const next = tv ? nextToPlay(tv.seasons ?? [], entry?.progress ?? null) : null;
  const [picked, setPicked] = useState<{ season: number; episode: number } | null>(null);
  const season = tv ? (picked?.season ?? next?.season ?? 1) : undefined;
  const episode = tv ? (picked?.episode ?? next?.episode ?? 1) : undefined;

  // null: not started. `from` 0 starts over; undefined resumes where you stopped.
  const [playing, setPlaying] = useState<{ from?: number; autoplay: boolean } | null>(null);
  const [theater, setTheater] = useState(false);
  const [mini, setMini] = useState(true);
  const [lights, setLights] = useState(false);
  const [info, setInfo] = useState({ server: lastServerIndex(), serverControls: false });
  const player = useRef<PlayerHandle>(null);

  const start = (from?: number) => setPlaying({ from, autoplay: true });
  // The page's own Play button starts the player up here.
  useEffect(() => {
    if (startSignal > 0) start();
  }, [startSignal]);
  // Only one player at a time: leaving the page (another title, full screen) stops this one.
  useFocusEffect(useCallback(() => () => setPlaying(null), []));

  const { data: positions } = useTitlePositions(type, id);
  const at = positionFor(positions, type, id, season, episode);
  const isMini = DESKTOP && mini && scrolledPast && !!playing;
  const side = width >= WIDE && !theater;
  // The mini player stays in the window's corner by following the scroll (CSS "fixed"
  // doesn't work inside the page's moving layers).
  const follow = useAnimatedStyle(
    () => (isMini ? { transform: [{ translateY: scrollY.get() + height - MINI.height - 24 - top }] } : { transform: [{ translateY: 0 }] }),
    [isMini, height, top]
  );

  const fullScreen = () => {
    setPlaying(null);
    router.push({ pathname: '/play/[type]/[id]', params: { type, id: String(id), ...(tv ? { season: String(season), episode: String(episode) } : {}), autoplay: '1' } });
  };
  const pickEpisode = (s: number, e: number) => {
    setPicked({ season: s, episode: e });
    setPlaying({ autoplay: true });
  };

  return (
    <View style={[styles.wrap, (lights || isMini) && { zIndex: 50 }]}>
      <View style={[styles.row, side && { flexDirection: 'row' }]}>
        <View style={[{ gap: t.space.sm, zIndex: 1 }, side ? { flex: 1 } : null]}>
          {lights ? <Pressable onPress={() => setLights(false)} accessibilityLabel="Lights on" style={fixed({ top: 0, left: 0, right: 0, bottom: 0, zIndex: 1, backgroundColor: 'rgba(0,0,0,0.94)' })} /> : null}
          <View style={[styles.box, { zIndex: 2 }]}>
            <Animated.View style={[isMini ? [styles.mini, { right: side ? -(SIDE + t.space.lg) : 0 }] : StyleSheet.absoluteFill, follow]}>
              {playing ? (
                <WatchSession
                  key={`${id}-${playing.from ?? 'saved'}`}
                  type={type}
                  id={id}
                  season={season}
                  episode={episode}
                  from={playing.from}
                  autoplay={playing.autoplay}
                  fullscreen={false}
                  onFullscreenChange={(on) => on && fullScreen()}
                  onEpisode={(s, e) => pickEpisode(s, e)}
                  onInfo={setInfo}
                  playerRef={player}
                />
              ) : (
                <View style={styles.cover}>
                  {details.backdropPath ? <Image source={{ uri: poster(details.backdropPath, 'w500')! }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]} />
                  <Button label={playLabel(type, tv ? { season: season!, episode: episode! } : null, at)} icon="play" onPress={() => start()} />
                  {at && at.seconds > 30 ? <Button label="Start over" variant="secondary" onPress={() => start(0)} /> : null}
                </View>
              )}
            </Animated.View>
          </View>
          <View style={styles.bar}>
            {DESKTOP ? (
              <>
                <Chip label="Theater" active={theater} onPress={() => setTheater(!theater)} />
                <Chip label="Mini player" active={mini} onPress={() => setMini(!mini)} />
                <Chip label="Lights off" active={lights} onPress={() => setLights(!lights)} />
              </>
            ) : null}
            {details.trailerKey ? <Chip label="Trailer" onPress={() => void WebBrowser.openBrowserAsync(`https://www.youtube.com/watch?v=${details.trailerKey}`)} /> : null}
            {playing ? <Chip label="Reload" onPress={() => player.current?.reload()} /> : null}
            <View style={{ flexGrow: 1 }} />
            {SERVERS.map((s, i) => (
              <Chip
                key={s.name}
                label={s.name}
                active={info.server === i}
                onPress={() => {
                  if (player.current && playing) return player.current.pickServer(i);
                  rememberServer(i);
                  setInfo((x) => ({ ...x, server: i }));
                }}
              />
            ))}
            {playing ? (
              <View style={styles.controls}>
                <Text variant="caption" tone="muted">
                  Zenith controls
                </Text>
                <Switch label="Zenith controls" value={!info.serverControls} onValueChange={() => player.current?.toggleServerControls()} />
              </View>
            ) : null}
          </View>
        </View>
        <View style={side ? styles.side : undefined}>
          {tv ? <Episodes show={tv} entry={entry} season={season!} episode={episode!} onPick={pickEpisode} /> : <Similar details={details} side={side} />}
        </View>
      </View>
    </View>
  );
}

function Episodes({ show, entry, season, episode, onPick }: { show: TvDetails; entry: LibraryItem | null; season: number; episode: number; onPick: (season: number, episode: number) => void }) {
  const t = useTheme();
  const styles = useStyles();
  const [shown, setShown] = useState(season);
  useEffect(() => setShown(season), [season]);
  const data = useSeason(show.tmdbId, shown);
  const seasons = (show.seasons ?? []).filter((s) => s.seasonNumber > 0);
  const watched = (e: number) => !!entry && (entry.progress.season > shown || (entry.progress.season === shown && entry.progress.episode >= e));
  return (
    <View style={styles.panel}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.space.sm }} style={{ flexGrow: 0 }}>
        {seasons.map((s) => (
          <Chip key={s.seasonNumber} label={`Season ${s.seasonNumber}`} active={shown === s.seasonNumber} onPress={() => setShown(s.seasonNumber)} />
        ))}
      </ScrollView>
      <ScrollView style={{ maxHeight: 420 }} nestedScrollEnabled>
        {data.data?.episodes.map((e) => {
          const on = shown === season && e.episodeNumber === episode;
          return (
            <Pressable key={e.episodeNumber} onPress={() => onPick(shown, e.episodeNumber)} accessibilityRole="button" accessibilityLabel={`Play ${episodeCode(shown, e.episodeNumber)}`} style={[styles.episode, on && { backgroundColor: t.c.surface3 }]}>
              <Text variant="bodyStrong" tone={on ? 'teal' : undefined} style={{ width: 28 }}>
                {e.episodeNumber}
              </Text>
              <Text numberOfLines={2} style={{ flex: 1 }} tone={watched(e.episodeNumber) ? 'muted' : undefined}>
                {e.name}
              </Text>
              {watched(e.episodeNumber) ? (
                <Text variant="caption" tone="teal">
                  ✓
                </Text>
              ) : null}
            </Pressable>
          );
        })}
        {data.isError ? <Button label="Try again" variant="secondary" onPress={() => data.refetch()} /> : null}
      </ScrollView>
    </View>
  );
}

function Similar({ details, side }: { details: TvDetails | MovieDetails; side: boolean }) {
  const t = useTheme();
  const styles = useStyles();
  if (!side || !details.recommendations.length) return null;
  return (
    <View style={styles.panel}>
      <Text variant="heading">You might also like</Text>
      <ScrollView style={{ maxHeight: 440 }} contentContainerStyle={{ gap: t.space.sm }}>
        {details.recommendations.slice(0, 12).map((r) => (
          <Pressable key={`${r.mediaType}-${r.tmdbId}`} onPress={() => openTitle(r.mediaType, r.tmdbId)} accessibilityRole="button" accessibilityLabel={`Open ${r.title}`} style={styles.episode}>
            <Poster path={r.posterPath} title={r.title} width={48} size="w185" rounded={t.radius.art} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={2}>{r.title}</Text>
              <Text variant="caption" tone="muted">
                {[r.year, r.rating ? `★ ${r.rating}` : null].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    wrap: { width: '100%', maxWidth: 1320, alignSelf: 'center', paddingHorizontal: t.space.lg, marginBottom: t.space.xl },
    row: { gap: t.space.lg },
    box: { width: '100%', aspectRatio: 16 / 9, maxHeight: 620, backgroundColor: chrome.black, borderRadius: t.radius.card },
    mini: { position: 'absolute', top: 0, width: MINI.width, height: MINI.height, zIndex: 60, borderRadius: t.radius.card, overflow: 'hidden', borderWidth: t.size.hairline, borderColor: t.c.rim, backgroundColor: chrome.black },
    cover: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: t.space.sm, overflow: 'hidden', borderRadius: t.radius.card },
    bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.space.sm },
    controls: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm },
    side: { width: SIDE },
    panel: { gap: t.space.sm, padding: t.space.md, borderRadius: t.radius.card, backgroundColor: t.c.surface1 },
    episode: { flexDirection: 'row', alignItems: 'center', gap: t.space.sm, padding: t.space.sm, borderRadius: t.radius.art, minHeight: 44 },
  })
);
