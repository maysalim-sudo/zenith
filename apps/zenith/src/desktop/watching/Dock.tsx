import { Image } from 'expo-image';
import { memo, useEffect, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { useSeason } from '@zenith/api/data/catalog';
import { backdrop, poster, still } from '@zenith/api/lib/format';
import type { CatalogItem, Episode, LibraryItem, TvDetails } from '@zenith/api/lib/types';
import { seasonWatchedCount } from '@/lib/progress';
import { showSnack } from '@/store/snack';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { openTitle } from '@/watch/nav';
import { canTick } from '../library/episodes';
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
import { web } from '../parts/web';
import { episodeMenu } from '../title/model';
import type { TonightItem } from '../tonight/model';
import { tonight } from '../tonight/store';

const CARD = 82;
const QUEUED = 56;
type At = { season: number; episode: number };

interface EpisodesProps {
  show: TvDetails;
  entry: LibraryItem | null;
  at: At;
  /** What it says and how far it is, for the one that's playing. */
  playing: { line: string; share: number };
  ticks: ReturnType<typeof useEpisodeTick>;
  onPlay: (ep: At) => void;
  onHide: () => void;
}

/** The show's episodes beside the picture; the one that's playing is in view. */
export function Episodes({ show, entry, at, playing, ticks, onPlay, onHide }: EpisodesProps) {
  const t = useTheme();
  const seasons = show.seasons.filter((s) => s.episodeCount > 0).sort((a, b) => (a.seasonNumber || 999) - (b.seasonNumber || 999));
  const [n, setN] = useState(at.season);
  useEffect(() => setN(at.season), [at.season]);
  const season = seasons.find((s) => s.seasonNumber === n);
  const list = useSeason(show.tmdbId, n);
  const place = ticks.at;
  const count = (s: { seasonNumber: number; episodeCount: number }) => (s.seasonNumber ? seasonWatchedCount(s.seasonNumber, s.episodeCount, place ? ({ ...entry, progress: place } as LibraryItem) : null) : 0);
  const seen = season ? count(season) : 0;
  const episodes = list.data?.episodes;
  const index = n === at.season ? (episodes?.findIndex((e) => e.episodeNumber === at.episode) ?? -1) : 0;
  const flat = useRef<FlatList<Episode>>(null);
  useEffect(() => {
    if (index >= 0 && episodes?.length) flat.current?.scrollToOffset({ offset: Math.max(0, (index - 2) * CARD), animated: false });
  }, [index, n, !episodes]);

  return (
    <View style={styles.fill}>
      <View style={styles.head}>
        <Button
          label={season?.name ?? `Season ${n}`}
          kind="quiet"
          strong
          menuWidth={230}
          menu={() => seasons.map((s) => ({ id: String(s.seasonNumber), label: s.name, keys: s.seasonNumber ? `${count(s)}/${s.episodeCount}` : String(s.episodeCount), checked: s.seasonNumber === n }))}
          onPick={(id) => setN(Number(id))}
        />
        <View style={styles.fill} />
        <Button iconOnly icon="panel-right" label="Hide the episodes" kind="quiet" onPress={onHide} />
      </View>
      {season && n > 0 ? (
        <View style={styles.count}>
          <T s="t12" c={2}>
            {seen} of {season.episodeCount} watched
          </T>
          <View style={[styles.bar, { backgroundColor: t.c.surface3 }]}>
            <View style={{ height: 3, width: `${(seen / season.episodeCount) * 100}%`, backgroundColor: t.c.accent }} />
          </View>
        </View>
      ) : null}
      {list.isError && !episodes ? (
        <Failed what={season?.name ?? 'this season'} error={list.error} onRetry={() => void list.refetch()} />
      ) : episodes ? (
        <FlatList
          ref={flat}
          data={episodes}
          keyExtractor={(e) => String(e.episodeNumber)}
          getItemLayout={(_, i) => ({ length: CARD, offset: CARD * i, index: i })}
          initialNumToRender={12}
          contentContainerStyle={styles.list}
          extraData={[place, at, playing]}
          renderItem={({ item: e }) => {
            const ep = { season: n, episode: e.episodeNumber };
            const on = n === at.season && e.episodeNumber === at.episode;
            const tickable = canTick(ep, show.lastAired);
            return (
              <Card
                episode={e}
                season={n}
                line={on ? playing.line : null}
                share={on ? playing.share : 0}
                on={on}
                // A special has no aired mark of its own; what's before the newest episode is out.
                out={n === 0 || tickable}
                tickable={tickable}
                watched={n > 0 && !!place && (place.season > n || (place.season === n && place.episode >= e.episodeNumber))}
                onTick={ticks.tick}
                onPlay={onPlay}
              />
            );
          }}
        />
      ) : (
        <View style={styles.wait}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} width="100%" height={CARD - 10} radius="box" />
          ))}
          <StillLoading />
        </View>
      )}
    </View>
  );
}

interface CardProps {
  episode: Episode;
  season: number;
  line: string | null;
  share: number;
  on: boolean;
  out: boolean;
  tickable: boolean;
  watched: boolean;
  onTick: (ep: At, watched: boolean) => void;
  onPlay: (ep: At) => void;
}

const Card = memo(
  function Card({ episode, season, line, share, on, out, tickable, watched, onTick, onPlay }: CardProps) {
    const t = useTheme();
    const ep = { season, episode: episode.episodeNumber };
    const code = epName(ep);
    const art = still(episode.stillPath);
    return (
      <View
        style={styles.card}
        {...web({
          onContextMenu: (e: MouseEvent) => {
            e.preventDefault();
            openMenu(
              episodeMenu(code, { aired: out && !on, tickable, watched }).filter((i) => i.id !== 'open'),
              { x: e.clientX, y: e.clientY },
              (id) => (id === 'play' ? onPlay(ep) : onTick(ep, !watched))
            );
          },
        })}
      >
        <Tap label={on ? `${code}, playing` : out ? `Play ${code}, ${episode.name}` : `${code} isn’t out yet`} disabled={!out || on} onPress={() => onPlay(ep)} style={[styles.inside, on && { backgroundColor: desk.sel }]} {...({ 'aria-current': on || undefined } as object)}>
          <View style={[styles.still, { backgroundColor: t.c.surface3 }]}>
            {art ? <Image source={{ uri: art }} style={[StyleSheet.absoluteFill, watched && !on ? styles.seen : null]} contentFit="cover" /> : <Icon name="film" size={18} color={desk.text3} />}
            {on ? (
              <>
                <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: desk.shadeMid }]}>
                  <Icon name="chart-no-axes-column" size={18} color={t.c.accent} weight={2.5} />
                </View>
                <View style={styles.progress}>
                  <View style={{ height: 3, width: `${share * 100}%`, backgroundColor: t.c.accent }} />
                </View>
              </>
            ) : null}
          </View>
          <View style={styles.words}>
            <T w={on ? '600' : '500'} c={on || !watched ? (out ? 1 : 3) : 2} numberOfLines={2}>
              {episode.episodeNumber}. {episode.name}
            </T>
            <T s="t12" c={on ? t.c.accent : 2} numberOfLines={1}>
              {line ?? (out ? (episode.runtime ? `${episode.runtime} min` : '') : 'Not out yet')}
            </T>
          </View>
        </Tap>
        {tickable ? (
          <View style={styles.tick}>
            <Tick on={watched} label={watched ? `Unmark ${code}` : `Mark ${code} watched`} onToggle={() => onTick(ep, !watched)} />
          </View>
        ) : null}
      </View>
    );
  },
  (a, b) => a.episode === b.episode && a.season === b.season && a.line === b.line && a.share === b.share && a.on === b.on && a.out === b.out && a.tickable === b.tickable && a.watched === b.watched
);

/** Beside a film: what's like it. */
export function Similar({ items, onHide }: { items: CatalogItem[]; onHide: () => void }) {
  const t = useTheme();
  return (
    <View style={styles.fill}>
      <View style={styles.head}>
        <T s="t14" w="600" accessibilityRole="header" style={styles.title}>
          More like this
        </T>
        <View style={styles.fill} />
        <Button iconOnly icon="panel-right" label="Hide this column" kind="quiet" onPress={onHide} />
      </View>
      <ScrollView style={styles.fill} contentContainerStyle={styles.list}>
        {items.map((i) => (
          <Tap key={`${i.mediaType}:${i.tmdbId}`} label={`Open ${i.title}`} onPress={() => openTitle(i.mediaType, i.tmdbId)} style={styles.inside}>
            <View style={[styles.poster, { backgroundColor: t.c.surface3 }]}>{i.posterPath ? <Image source={{ uri: poster(i.posterPath, 'w185')! }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>
            <View style={styles.words}>
              <T w="500" numberOfLines={2}>
                {i.title}
              </T>
              <T s="t12" c={2}>
                {[i.year, i.rating ? `★ ${i.rating.toFixed(1)}` : null].filter(Boolean).join(' · ')}
              </T>
            </View>
          </Tap>
        ))}
      </ScrollView>
    </View>
  );
}

/** The rest of the evening. `on`: it goes on by itself after this one. */
export function Queue({ items, on, ends, onPlay }: { items: TonightItem[]; on: boolean; ends: string | null; onPlay: (i: TonightItem) => void }) {
  const drag = useRef<{ id: string; y: number; from: number } | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  const to = (id: string, index: number) => {
    const target = items[Math.max(0, Math.min(items.length - 1, index))];
    const at = tonight.now().findIndex((i) => i.id === target.id);
    if (target.id !== id && at >= 0) tonight.moveTo(id, at);
  };
  const off = (i: TonightItem) => {
    const before = tonight.now();
    tonight.drop(i.id);
    showSnack({ message: `Took ${i.title} off Tonight`, undo: () => tonight.put(before) });
  };
  const pick = (what: string, i: TonightItem, index: number) => (what === 'play' ? onPlay(i) : what === 'up' ? to(i.id, index - 1) : what === 'down' ? to(i.id, index + 1) : off(i));
  if (!items.length && !ends) return null;
  return (
    <View style={styles.queue}>
      {items.length ? (
        <View style={styles.after}>
          <T s="t14" w="600" accessibilityRole="header" style={styles.fill}>
            {on ? 'After this' : 'On Tonight'}
          </T>
          {on ? (
            <T s="t12" c={2}>
              From Tonight
            </T>
          ) : null}
        </View>
      ) : null}
      <ScrollView style={{ maxHeight: QUEUED * 3 }}>
        {items.map((i, index) => (
          <View
            key={i.id}
            style={[styles.queued, held === i.id && { backgroundColor: desk.sel }]}
            {...web({
              onContextMenu: (e: MouseEvent) => {
                e.preventDefault();
                openMenu(
                  [
                    { id: 'play', label: 'Play now', icon: 'play' },
                    ...(index ? [{ id: 'up', label: 'Move up', icon: 'arrow-up' as const }] : []),
                    ...(index < items.length - 1 ? [{ id: 'down', label: 'Move down', icon: 'arrow-down' as const }] : []),
                    { id: 'off', label: 'Take off Tonight', icon: 'x', line: true },
                  ],
                  { x: e.clientX, y: e.clientY },
                  (what) => pick(what, i, index)
                );
              },
            })}
          >
            <Tap label={`Play ${i.title}`} onPress={() => onPlay(i)} style={styles.what}>
              <View style={styles.wide}>{i.art ? <Image source={{ uri: backdrop(i.art, 'w780')! }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>
              <View style={styles.words}>
                <T w="500" numberOfLines={1}>
                  {i.title}
                </T>
                <T s="t12" c={2} numberOfLines={1}>
                  {[i.mediaType === 'tv' ? epName({ season: i.season!, episode: i.episode! }) : 'Movie', `${i.about ? 'about ' : ''}${i.minutes} min`].join(' · ')}
                </T>
              </View>
            </Tap>
            {items.length > 1 ? (
              <View
                style={styles.grip}
                {...web({
                  'aria-hidden': true,
                  onPointerDown: (e: PointerEvent) => {
                    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                    drag.current = { id: i.id, y: e.clientY, from: index };
                    setHeld(i.id);
                  },
                  onPointerMove: (e: PointerEvent) => {
                    const d = drag.current;
                    if (d?.id !== i.id) return;
                    to(i.id, d.from + Math.round((e.clientY - d.y) / QUEUED));
                  },
                  onPointerUp: () => {
                    drag.current = null;
                    setHeld(null);
                  },
                  onPointerCancel: () => {
                    drag.current = null;
                    setHeld(null);
                  },
                })}
              >
                <Icon name="grip-vertical" size={15} color={desk.text2} />
              </View>
            ) : null}
          </View>
        ))}
      </ScrollView>
      {ends ? (
        <T s="t12" c={2} style={styles.ends}>
          {ends}
        </T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  head: { height: 48, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 14, paddingTop: 6 },
  title: { paddingLeft: 12 },
  count: { paddingHorizontal: 24, paddingBottom: 12, gap: 8 },
  bar: { height: 3, borderRadius: desk.radius.key, overflow: 'hidden' },
  list: { paddingHorizontal: 12, paddingBottom: 12 },
  wait: { paddingHorizontal: 22, gap: 10, paddingTop: 6 },
  card: { height: CARD, paddingBottom: 6 },
  inside: { minHeight: 76, borderRadius: desk.radius.box, flexDirection: 'row', alignItems: 'center', paddingLeft: 10, paddingRight: 44, gap: 12 },
  still: { width: 103, height: 58, borderRadius: desk.radius.key, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  seen: { opacity: 0.6 },
  progress: { position: 'absolute', left: 4, right: 4, bottom: 4, height: 3, borderRadius: desk.radius.key, overflow: 'hidden', backgroundColor: desk.onArt },
  words: { flex: 1, minWidth: 0 },
  tick: { position: 'absolute', right: 8, top: 23 },
  poster: { width: 40, height: 60, borderRadius: desk.radius.key, overflow: 'hidden' },
  queue: { borderTopWidth: 1, borderColor: desk.line, paddingTop: 12, paddingBottom: 14 },
  after: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 6 },
  queued: { height: QUEUED, marginHorizontal: 14, flexDirection: 'row', alignItems: 'center', borderRadius: desk.radius.box },
  what: { flex: 1, minWidth: 0, height: QUEUED - 4, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 10, borderRadius: desk.radius.box },
  wide: { width: 78, height: 44, borderRadius: desk.radius.key, overflow: 'hidden' },
  grip: { width: 30, height: 40, alignItems: 'center', justifyContent: 'center', cursor: 'grab', touchAction: 'none' } as object,
  ends: { paddingHorizontal: 24, marginTop: 10 },
});
