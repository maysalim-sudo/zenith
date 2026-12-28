import { Image } from 'expo-image';
import { memo, useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSeason } from '@zenith/api/data/catalog';
import { positionFor, useTitlePositions } from '@zenith/api/data/positions';
import { parseDay, relativeDay, still } from '@zenith/api/lib/format';
import type { Episode, LibraryItem, Position, TvDetails } from '@zenith/api/lib/types';
import { positionShare } from '@zenith/api/lib/watchLink';
import { seasonWatchedCount } from '@/lib/progress';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { play } from '@/watch/nav';
import { canTick, episodeState, type EpisodeState } from '../library/episodes';
import type { useEpisodeTick } from '../library/useEpisodeTick';
import { epName } from '../library/view';
import { openMenu } from '../menu/store';
import { Button } from '../parts/Button';
import { Failed } from '../parts/Empty';
import { Icon } from '../parts/Icon';
import { Skeleton, StillLoading } from '../parts/Skeleton';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { Tick } from '../parts/Tick';
import { element, web } from '../parts/web';
import { episodeMenu, firstShown, tabsFit } from './model';

const ROW = 60;
/** Room for the date and the minutes beside a name. */
const WIDE = 620;

interface SeasonsProps {
  show: TvDetails;
  entry: LibraryItem | null;
  seasons: TvDetails['seasons'];
  /** The season shown. */
  n: number;
  onSeason: (n: number) => void;
  /** An episode to show in full. */
  open: number | null;
  next: Position | null;
  ticks: ReturnType<typeof useEpisodeTick>;
  width: number;
  /** How many rows are drawn: more as you go down. */
  rows: number;
}

/** A show's seasons, and the episodes of the one that's picked. */
export function Seasons({ show, entry, seasons, n, onSeason, open, next, ticks, width, rows }: SeasonsProps) {
  const { at, tick, tickSeason } = ticks;
  const id = show.tmdbId;
  const season = seasons.find((s) => s.seasonNumber === n);
  const list = useSeason(id, n, !!season);
  const { data: positions } = useTitlePositions('tv', id);
  const count = (s: number, episodes: number) => seasonWatchedCount(s, episodes, at ? ({ ...entry, progress: at } as LibraryItem) : null);
  const [full, setFull] = useState<number | null>(open);
  useEffect(() => setFull(open), [open, n]);

  // Where the list starts is settled when the season opens: a tick never moves the rows.
  const [start, setStart] = useState<{ n: number; from: number } | null>(null);
  if (start?.n !== n && list.data) setStart({ n, from: firstShown(next?.season === n ? next.episode : null, open) });
  const from = open !== null && start && open < start.from ? 1 : (start?.from ?? 1);

  const latest = useRef(tick);
  latest.current = tick;
  const onTick = useCallback((e: number, watched: boolean) => latest.current({ season: n, episode: e }, watched), [n]);
  const onPlay = useCallback((e: number) => play('tv', id, n, e), [id, n]);
  const onOpen = useCallback((e: number) => setFull((f) => (f === e ? null : e)), []);

  if (!season) return null;
  const seen = count(n, season.episodeCount);
  const complete = seen >= season.episodeCount;
  const canSeason = canTick({ season: n, episode: 1 }, show.lastAired);
  const tabs = seasons.length > 1 && tabsFit(seasons.map((s) => s.name), width - 260);
  return (
    <View style={{ width }}>
      <View style={styles.bar}>
        {tabs ? (
          <View style={styles.tabs} {...web({ role: 'tablist', 'aria-label': 'Seasons' })}>
            {seasons.map((s) => (
              <Tab key={s.seasonNumber} label={s.name} on={s.seasonNumber === n} onPress={() => onSeason(s.seasonNumber)} />
            ))}
          </View>
        ) : seasons.length > 1 ? (
          <Button
            label={season.name}
            kind="quiet"
            strong
            menu={() => seasons.map((s) => ({ id: String(s.seasonNumber), label: s.name, keys: s.seasonNumber ? `${count(s.seasonNumber, s.episodeCount)}/${s.episodeCount}` : String(s.episodeCount), checked: s.seasonNumber === n }))}
            menuWidth={230}
            onPick={(s) => onSeason(Number(s))}
          />
        ) : (
          <T s="t14" w="600" style={styles.only}>
            {season.name}
          </T>
        )}
        <View style={styles.grow} />
        {n && seen ? (
          <T s="t12" c={2}>
            {seen} of {season.episodeCount} watched
          </T>
        ) : null}
        {canSeason ? <Button label={complete ? 'Unmark season' : 'Mark season watched'} kind="quiet" onPress={() => tickSeason(season, !complete)} /> : null}
      </View>
      <View style={styles.line} />
      {list.isError && !list.data ? (
        <View style={styles.failed}>
          <Failed what={season.name} error={list.error} onRetry={() => void list.refetch()} />
        </View>
      ) : list.data ? (
        <>
        {from > 1 ? (
          <Tap label={`Show episodes 1 to ${from - 1}`} onPress={() => setStart({ n, from: 1 })} style={styles.earlier}>
            <T s="t12" c={2} w="500">
              {`Show episodes 1 to ${from - 1}`}
            </T>
          </Tap>
        ) : null}
        {list.data.episodes.filter((e) => e.episodeNumber >= from).slice(0, Math.max(rows, (open ?? 0) + 5)).map((e) => {
          const ep = { season: n, episode: e.episodeNumber };
          const place = positionFor(positions, 'tv', id, n, e.episodeNumber);
          return (
            <Row
              key={e.episodeNumber}
              episode={e}
              season={n}
              state={episodeState(ep, at, show.lastAired, next)}
              tickable={canTick(ep, show.lastAired)}
              started={place ? positionShare(place.seconds, place.duration) : 0}
              wide={width >= WIDE}
              full={full === e.episodeNumber}
              arrive={open === e.episodeNumber}
              onTick={onTick}
              onPlay={onPlay}
              onOpen={onOpen}
            />
          );
        })}
        </>
      ) : (
        <View style={styles.loading}>
          {Array.from({ length: Math.min(8, season.episodeCount) }, (_, i) => (
            <Skeleton key={i} width="100%" height={ROW - 10} radius="box" />
          ))}
          <StillLoading />
        </View>
      )}
    </View>
  );
}

function Tab({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Tap label={label} onPress={onPress} accessibilityRole="tab" {...({ 'aria-selected': on } as object)} style={[styles.tab, on && { backgroundColor: desk.sel }]}>
      <T s="t14" w="600" c={on ? 1 : 2} numberOfLines={1}>
        {label}
      </T>
    </Tap>
  );
}

interface RowProps {
  episode: Episode;
  season: number;
  state: EpisodeState;
  tickable: boolean;
  /** How far in you stopped, 0 to 1. */
  started: number;
  wide: boolean;
  full: boolean;
  /** The one an address asked for: the page comes to it. */
  arrive: boolean;
  onTick: (episode: number, watched: boolean) => void;
  onPlay: (episode: number) => void;
  onOpen: (episode: number) => void;
}

const dayOf = (date: string) => parseDay(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** One episode. Its picture plays it; its words show all of what it's about. */
const Row = memo(function Row({ episode, season, state, tickable, started, wide, full, arrive, onTick, onPlay, onOpen }: RowProps) {
  const t = useTheme();
  const box = useRef<ComponentRef<typeof View>>(null);
  const [hovered, setHovered] = useState(false);
  const n = episode.episodeNumber;
  const code = epName({ season, episode: n });
  const watched = state === 'watched';
  const aired = state !== 'unaired';
  const next = state === 'next';
  const art = still(episode.stillPath);
  const when = episode.airDate ? (aired ? dayOf(episode.airDate) : relativeDay(episode.airDate)) : 'No date';
  const minutes = episode.runtime ? `${episode.runtime} min` : '';
  useEffect(() => {
    if (arrive) element(box.current)?.scrollIntoView({ block: 'center' });
  }, [arrive]);
  const pick = (id: string) => (id === 'play' ? onPlay(n) : id === 'open' ? !full && onOpen(n) : onTick(n, !watched));
  return (
    <View
      ref={box}
      style={[styles.row, next ? { backgroundColor: desk.sel } : hovered ? { backgroundColor: desk.hover } : null]}
      {...web({
        role: 'group',
        'aria-label': `${code}, ${episode.name}`,
        'aria-current': next ? 'step' : undefined,
        onMouseEnter: () => setHovered(true),
        onMouseLeave: () => setHovered(false),
        onContextMenu: (e: MouseEvent) => {
          e.preventDefault();
          openMenu(episodeMenu(code, { aired, tickable, watched }), { x: e.clientX, y: e.clientY }, pick);
        },
      })}
    >
      <T c={3} w={next ? '600' : '400'} style={styles.number}>
        {n}
      </T>
      <Tap label={aired ? `Play ${code}` : `${code} isn’t out yet`} hover={null} disabled={!aired} onPress={() => onPlay(n)} style={[styles.still, { backgroundColor: t.c.surface3 }]}>
        {art ? <Image source={{ uri: art }} style={[StyleSheet.absoluteFill, watched && !hovered ? styles.seen : null]} contentFit="cover" /> : null}
        {(hovered || !art) && aired ? (
          <View style={[StyleSheet.absoluteFill, styles.middle, art ? { backgroundColor: desk.shadeMid } : null]}>
            <Icon name="play" size={16} color={art ? desk.onInk : desk.text2} filled />
          </View>
        ) : null}
        {started ? (
          <View style={styles.place}>
            <View style={{ height: 3, width: `${Math.round(started * 100)}%`, backgroundColor: t.c.accent }} />
          </View>
        ) : null}
      </Tap>
      <Tap label={`About ${code}`} hover={null} onPress={() => onOpen(n)} {...({ 'aria-expanded': full } as object)} style={styles.words}>
        <T w={next ? '600' : '500'} c={watched ? 2 : aired ? 1 : 3} numberOfLines={full ? undefined : 1}>
          {episode.name}
        </T>
        <T s="t12" c={2} numberOfLines={full ? undefined : 1} style={styles.about}>
          {[!wide || full ? [when, minutes, full && episode.rating ? `★ ${episode.rating.toFixed(1)}` : ''].filter(Boolean).join(' · ') : '', episode.overview || (full ? 'Nothing written about this one yet.' : '')].filter(Boolean).join(full ? '\n' : ' · ')}
        </T>
      </Tap>
      {wide ? (
        <>
          <T s="t12" c={2} style={styles.when} numberOfLines={1}>
            {when}
          </T>
          <T s="t12" c={2} style={styles.minutes}>
            {minutes}
          </T>
        </>
      ) : null}
      <View style={styles.tick}>{tickable ? <Tick on={watched} label={watched ? `Unmark ${code}` : `Mark ${code} watched`} onToggle={() => onTick(n, !watched)} /> : null}</View>
    </View>
  );
});

const styles = StyleSheet.create({
  bar: { height: 40, flexDirection: 'row', alignItems: 'center', paddingBottom: 8, gap: 8 },
  tabs: { flexDirection: 'row', gap: 2 },
  tab: { height: 32, paddingHorizontal: 12, justifyContent: 'center', borderRadius: desk.radius.row },
  only: { paddingLeft: 12 },
  grow: { flex: 1 },
  line: { height: 1, marginHorizontal: 12, marginBottom: 5, backgroundColor: desk.line },
  failed: { height: 220 },
  loading: { gap: 13, paddingHorizontal: 12, paddingTop: 6 },
  earlier: { height: 30, marginBottom: 3, borderRadius: desk.radius.row, justifyContent: 'center', paddingLeft: 42 },
  row: { minHeight: ROW, marginBottom: 3, borderRadius: desk.radius.box, flexDirection: 'row', alignItems: 'flex-start', paddingLeft: 12, paddingRight: 6 },
  number: { width: 20, marginTop: 21, textAlign: 'right' },
  still: { width: 82, height: 46, marginTop: 7, marginLeft: 10, borderRadius: desk.radius.key, overflow: 'hidden' },
  middle: { alignItems: 'center', justifyContent: 'center' },
  seen: { opacity: 0.6 },
  place: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: desk.onArt },
  words: { flex: 1, minWidth: 0, marginLeft: 14, paddingVertical: 11, minHeight: ROW },
  about: { marginTop: 2 },
  when: { width: 104, marginTop: 21, textAlign: 'right' },
  minutes: { width: 70, marginTop: 21, textAlign: 'right' },
  tick: { width: 30, marginTop: 15, marginLeft: 12 },
});
