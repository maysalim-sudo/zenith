import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { tvQuery, useMovie, useSeason } from '@zenith/api/data/catalog';
import { backdrop, itemKey, plural, poster, relativeDay, STATUS_LABEL } from '@zenith/api/lib/format';
import type { LibraryItem, MovieDetails, Status, TvDetails, UpNextEntry } from '@zenith/api/lib/types';
import { seasonWatchedCount } from '@/lib/progress';
import { hexAlpha } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { openTitle, play } from '@/watch/nav';
import { HAS, moveMenu, shelfOf, titleMenu } from '../menu/items';
import { Button } from '../parts/Button';
import { Failed } from '../parts/Empty';
import { Icon } from '../parts/Icon';
import { useOnArt } from '../parts/onArt';
import { Skeleton, StillLoading } from '../parts/Skeleton';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { setDesktopSettings } from '../settings/store';
import { BulkActions } from './BulkBar';
import { EPISODE_ROW, EpisodeRow } from './EpisodeRow';
import { canTick, episodeState, openingSeason } from './episodes';
import { pickTitle, titleActions, toPlay } from './titleActions';
import { useEpisodeTick } from './useEpisodeTick';
import { clock, epName, minutesLeft } from './view';

export const DETAILS_WIDTH = 340;
const ART = 192;
/** From this window height the top of the pane stays, and only the episodes scroll. */
const TALL = 760;

/** Beside a shelf: the picked title, or what can be done to all the picked ones. */
export function Details({ items, entry }: { items: LibraryItem[]; entry: UpNextEntry | undefined }) {
  const t = useTheme();
  const onArt = useOnArt();
  const one = items.length === 1 ? items[0] : null;
  return (
    <View style={[styles.pane, { backgroundColor: t.c.surface1 }]} role="complementary" accessibilityLabel="Details">
      {one ? <Title key={itemKey(one.mediaType, one.tmdbId)} item={one} entry={entry} /> : items.length ? <Several items={items} /> : <T c={2} style={styles.none}>Pick a title to see it here.</T>}
      <Tap label="Hide details" onPress={() => setDesktopSettings({ details: false })} hover={one ? desk.shade : undefined} style={[styles.hide, one ? onArt : null]}>
        <Icon name="panel-right" color={t.c.text} />
      </Tap>
    </View>
  );
}

function Several({ items }: { items: LibraryItem[] }) {
  return (
    <View style={styles.several}>
      <T s="t22" w="600">
        {items.length} titles
      </T>
      <T c={2} numberOfLines={6}>
        {items.map((i) => i.showName).join(', ')}
      </T>
      <BulkActions items={items} style={styles.wrap} />
    </View>
  );
}

/** Whether something has stood still: holding an arrow key down doesn't ask the server for every title. */
export function useSettled(ms: number): boolean {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), ms);
    return () => clearTimeout(timer);
  }, [ms]);
  return settled;
}

function Title({ item, entry }: { item: LibraryItem; entry: UpNextEntry | undefined }) {
  const t = useTheme();
  const settled = useSettled(150);
  const tv = item.mediaType === 'tv';
  const show = useQuery({ ...tvQuery(item.tmdbId), enabled: settled && tv });
  const film = useMovie(settled && !tv ? item.tmdbId : 0);
  const query = tv ? show : film;
  const details = query.data as TvDetails | MovieDetails | undefined;
  const { at, tick, tickSeason } = useEpisodeTick(tv ? item : null, item.tmdbId);

  const seasons = (show.data?.seasons ?? []).filter((s) => s.episodeCount > 0).sort((a, b) => (a.seasonNumber || 999) - (b.seasonNumber || 999));
  const next = show.data ? toPlay(seasons, at, show.data.lastAired) : entry?.next?.aired ? entry.next : null;
  const [asked, setAsked] = useState<number | null>(null);
  const n = openingSeason(seasons, next, asked);
  const season = seasons.find((s) => s.seasonNumber === n);
  const list = useSeason(item.tmdbId, n, settled && tv && !!season);

  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const fixed = useWindowDimensions().height >= TALL && tv;
  const nextAt = list.data && next?.season === n ? list.data.episodes.findIndex((e) => e.episodeNumber === next.episode) : -1;
  // A long season opens where you are.
  const shown = useRef('');
  useEffect(() => {
    if (!list.data || shown.current === String(n)) return;
    shown.current = String(n);
    // In a low window that would hide the title, so there it stays where it is.
    if (fixed) scroll.current?.scrollTo({ y: Math.max(0, nextAt - 3) * EPISODE_ROW, animated: false });
  }, [list.data, n, nextAt, fixed]);

  const id = item.tmdbId;
  const onPlay = useCallback((e: number) => play('tv', id, n, e), [id, n]);
  const onOpen = useCallback((e: number) => openTitle('tv', id, { season: n, episode: e }), [id, n]);
  const latest = useRef(tick);
  latest.current = tick;
  const onTick = useCallback((e: number, watched: boolean) => latest.current({ season: n, episode: e }, watched), [n]);

  const uri = backdrop(details?.backdropPath ?? item.backdropPath) ?? poster(item.posterPath, 'w500');
  const facts = [
    details?.year ?? item.year,
    (details?.genres ?? item.genres ?? []).slice(0, 2).join(', '),
    tv ? show.data?.networks[0] : item.runtime ? clock(item.runtime) : null,
    details?.rating ? details.rating.toFixed(1) : null,
  ].filter(Boolean);
  const seen = tv ? seasons.reduce((sum, s) => sum + seasonWatchedCount(s.seasonNumber, s.episodeCount, at ? { ...item, progress: at } : null), 0) : 0;
  const total = show.data?.numberOfEpisodes || item.totalEpisodes || 0;
  const watched = show.data ? seen : (item.progress.totalEpisodesWatched ?? 0);
  const left = entry ? minutesLeft(entry) : null;
  const complete = !!season && seasonWatchedCount(n, season.episodeCount, at ? { ...item, progress: at } : null) >= season.episodeCount;
  const canSeason = !!season && canTick({ season: n, episode: 1 }, show.data?.lastAired ?? null);

  const head = (
    <View>
      <View style={[styles.art, { backgroundColor: t.c.surface2 }]}>
        {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        <LinearGradient colors={[hexAlpha(t.c.surface1, 0), t.c.surface1]} style={styles.fade} />
      </View>
      <View style={styles.about}>
        <Tap label={`Open ${item.showName}`} hover={null} onPress={() => titleActions.open(item)}>
          <T s="t22" w="600" numberOfLines={2} accessibilityRole="header">
            {item.showName}
          </T>
        </Tap>
        <T s="t12" c={2} numberOfLines={1} style={styles.facts}>
          {facts.join(' · ')}
        </T>
        <View style={styles.buttons}>
          <Button label={tv && next ? `Play ${epName(next)}` : 'Play'} icon="play" kind="main" onPress={() => (tv && next ? play('tv', id, next.season, next.episode) : void titleActions.play(item))} />
          <Button
            label={!tv && item.isWatched ? 'Watched' : STATUS_LABEL[shelfOf(item)]}
            menu={() => moveMenu([item])}
            onPick={(m) => void titleActions.moveTo([item], m.split(':')[1] as Status)}
          />
          <Button label="More" iconOnly icon="ellipsis" menu={() => titleMenu([item], entry, HAS)} menuWidth={262} onPick={(m) => pickTitle(m, [item])} />
        </View>
        {tv ? (
          <>
            <View style={styles.progress}>
              <T s="t12" c={2}>
                {total ? (watched ? (watched >= total ? `All ${total} watched` : `${watched} of ${total} watched`) : plural(total, 'episode')) : ''}
              </T>
              <T s="t12" c={2}>
                {left ? `${clock(left)} left` : ''}
              </T>
            </View>
            <View style={styles.bar}>
              <View style={[styles.done, { width: `${total ? Math.min(100, (watched / total) * 100) : 0}%`, backgroundColor: t.c.accent }]} />
            </View>
          </>
        ) : (
          <FilmText item={item} text={film.data?.overview} loading={!film.data && !film.isError} />
        )}
      </View>
      {season ? (
        <View style={styles.season}>
          <Button
            label={season.name}
            kind="quiet"
            strong
            menu={() => seasons.map((s) => ({ id: String(s.seasonNumber), label: s.name, keys: s.seasonNumber ? `${seasonWatchedCount(s.seasonNumber, s.episodeCount, at ? { ...item, progress: at } : null)}/${s.episodeCount}` : String(s.episodeCount), checked: s.seasonNumber === n }))}
            menuWidth={230}
            onPick={(s) => setAsked(Number(s))}
          />
          <View style={styles.grow} />
          {canSeason ? <Button label={complete ? 'Unmark all' : 'Mark all watched'} kind="quiet" onPress={() => tickSeason(season, !complete)} /> : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <>
      {fixed ? head : null}
      <ScrollView ref={scroll} style={styles.scroll} contentContainerStyle={styles.content}>
        {fixed ? null : head}
        {query.isError && !details ? (
          <Failed what={tv ? 'the episodes' : 'this film'} error={query.error} onRetry={() => void query.refetch()} />
        ) : !tv ? null : list.isError && !list.data ? (
          <Failed what={season?.name ?? 'the episodes'} error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data && season ? (
          list.data.episodes.map((e) => {
            const ep = { season: n, episode: e.episodeNumber };
            const lastAired = show.data?.lastAired ?? null;
            return <EpisodeRow key={e.episodeNumber} episode={e} season={n} state={episodeState(ep, at, lastAired, next)} tickable={canTick(ep, lastAired)} onTick={onTick} onPlay={onPlay} onOpen={onOpen} />;
          })
        ) : (
          <View style={styles.loading}>
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} width="100%" height={EPISODE_ROW - 8} radius="row" />
            ))}
            {settled ? <StillLoading /> : null}
          </View>
        )}
      </ScrollView>
      <View style={styles.foot}>
        <T s="t12" c={2} numberOfLines={1} style={styles.line}>
          {comes(show.data, film.data) }
        </T>
        <View style={styles.keys}>
          <KeyHint name="Enter" does="Open" />
          <KeyHint name="Space" does="Play" />
          <KeyHint name="W" does="Watched" />
        </View>
      </View>
    </>
  );
}

function FilmText({ item, text, loading }: { item: LibraryItem; text?: string; loading: boolean }) {
  return (
    <View style={styles.film}>
      {loading ? (
        <>
          <Skeleton width="100%" height={12} radius="key" />
          <Skeleton width="92%" height={12} radius="key" />
          <Skeleton width="60%" height={12} radius="key" />
        </>
      ) : (
        <T c={2} selectable>
          {text}
        </T>
      )}
      <View style={styles.wrap}>
        <Button label={item.isWatched ? 'Mark not watched' : 'Mark watched'} icon={item.isWatched ? undefined : 'check'} onPress={() => (item.isWatched ? void titleActions.unwatched(item) : void titleActions.watched([item]))} />
      </View>
    </View>
  );
}

/** What comes next, for the foot of the pane. */
function comes(show: TvDetails | undefined, film: MovieDetails | undefined): string {
  if (film) return film.releaseDate ? `Released ${new Date(`${film.releaseDate}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}` : '';
  if (!show) return '';
  if (show.nextToAir?.airDate) return `Next: ${epName(show.nextToAir)}, ${relativeDay(show.nextToAir.airDate)}`;
  if (show.status === 'Ended' || show.status === 'Canceled') return show.status === 'Ended' ? 'This show has ended' : 'This show was cancelled';
  return 'The next episode has no date yet';
}

export function KeyHint({ name, does }: { name: string; does: string }) {
  const t = useTheme();
  return (
    <View style={styles.hint}>
      <View style={[styles.key, { backgroundColor: t.c.surface4 }]}>
        <T s="t11" w="500" c={2}>
          {name}
        </T>
      </View>
      <T s="t12" c={2}>
        {does}
      </T>
    </View>
  );
}

export const styles = StyleSheet.create({
  pane: { width: DETAILS_WIDTH, borderLeftWidth: 1, borderColor: desk.line },
  none: { padding: 24, paddingTop: 72, textAlign: 'center' },
  hide: { position: 'absolute', right: 9, top: 7, width: 30, height: 30, borderRadius: desk.radius.row, alignItems: 'center', justifyContent: 'center' },
  several: { padding: 20, paddingTop: 52, gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: 12 },
  art: { height: ART },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 101 },
  // The title stands on the end of the picture.
  about: { marginTop: -21, paddingHorizontal: 20 },
  facts: { marginTop: 5 },
  buttons: { flexDirection: 'row', gap: 6, marginTop: 10 },
  line: { minHeight: 16 },
  progress: { minHeight: 16, flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, marginBottom: 5 },
  bar: { height: 3, borderRadius: 2, backgroundColor: desk.sel, overflow: 'hidden' },
  done: { height: 3 },
  film: { marginTop: 18, gap: 10 },
  season: { flexDirection: 'row', alignItems: 'center', marginTop: 15, marginBottom: 4, paddingLeft: 14, paddingRight: 8 },
  grow: { flex: 1 },
  loading: { gap: 8, paddingHorizontal: 20, paddingTop: 12 },
  foot: { height: 86, borderTopWidth: 1, borderColor: desk.line, paddingHorizontal: 20, paddingTop: 9, gap: 9 },
  keys: { flexDirection: 'row', gap: 14 },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  key: { height: 18, borderRadius: desk.radius.key, paddingHorizontal: 5, justifyContent: 'center' },
});
