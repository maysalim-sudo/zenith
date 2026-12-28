import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { tvQuery, useMovie } from '@zenith/api/data/catalog';
import { addTitle, invalidateLibrary, removeItem, useEntry, useUpNext } from '@zenith/api/data/library';
import { positionFor, useTitlePositions } from '@zenith/api/data/positions';
import { backdrop, itemKey, plural, poster, STATUS_LABEL } from '@zenith/api/lib/format';
import type { LibraryItem, MediaType, MovieDetails, Status, TvDetails } from '@zenith/api/lib/types';
import { positionLabel } from '@zenith/api/lib/watchLink';
import { usePosterPalette } from '@/features/title/usePosterPalette';
import { openTrailer } from '@/lib/openLink';
import { usePendingRemovals } from '@/store/pendingRemoval';
import { showSnack } from '@/store/snack';
import { hexAlpha } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { usePane } from '@/ui/usePane';
import { play } from '@/watch/nav';
import { openingSeason } from '../library/episodes';
import { pickTitle, titleActions, toPlay } from '../library/titleActions';
import { useEpisodeTick } from '../library/useEpisodeTick';
import { epName } from '../library/view';
import { moveMenu, shelfOf } from '../menu/items';
import { Button } from '../parts/Button';
import { Failed } from '../parts/Empty';
import { Icon } from '../parts/Icon';
import { Skeleton, StillLoading } from '../parts/Skeleton';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { tonight, useTonight } from '../tonight/store';
import { Aside, Cast } from './Aside';
import { addMenu, asideWidth, pageMenu, titleFacts } from './model';
import { Seasons } from './Seasons';

const EDGE = 32;

/** A show's or a film's page. `season` and `episode` in the address open it there. */
export function TitleScreen() {
  const p = useLocalSearchParams<{ type: string; id: string; season?: string; episode?: string }>();
  const type: MediaType = p.type === 'movie' ? 'movie' : 'tv';
  const id = Number(p.id);
  // Another title: nothing of the last one stays.
  return <Page key={itemKey(type, id)} type={type} id={id} season={p.season ? Number(p.season) : null} episode={p.episode ? Number(p.episode) : null} />;
}

function Page({ type, id, season: asked, episode: open }: { type: MediaType; id: number; season: number | null; episode: number | null }) {
  const t = useTheme();
  const tv = type === 'tv';
  const show = useQuery({ ...tvQuery(id), enabled: tv && id > 0 });
  const film = useMovie(tv ? 0 : id);
  const query = tv ? show : film;
  const details = query.data as TvDetails | MovieDetails | undefined;
  const { data: saved } = useEntry(type, id);
  const going = usePendingRemovals().has(itemKey(type, id));
  const entry = going ? null : saved;
  const ticks = useEpisodeTick(tv ? entry : null, id);
  const pane = usePane();
  // Without the scrollbar, which on Windows takes room.
  const [inside, setInside] = useState(0);
  const width = inside || pane.width - 1;
  const [rows, setRows] = useState(40);

  const pal = usePosterPalette(poster(details?.posterPath, 'w185'));
  const back = pal.tinted ? pal.page : t.c.surface1;

  if (query.isError && !details)
    return (
      <View style={[styles.fill, { backgroundColor: t.c.surface1 }]}>
        <Failed what={tv ? 'this show' : 'this film'} error={query.error} onRetry={() => void query.refetch()} />
      </View>
    );

  const seasons = (show.data?.seasons ?? []).filter((s) => s.episodeCount > 0).sort((a, b) => (a.seasonNumber || 999) - (b.seasonNumber || 999));
  const next = show.data?.lastAired ? toPlay(seasons, ticks.at, show.data.lastAired) : null;
  const n = openingSeason(seasons, next, asked);
  const side = asideWidth(width);
  const main = side ? width - EDGE - side - 60 : width - EDGE * 2;
  const artWidth = Math.round(Math.min(900, Math.max(420, width * 0.537)));
  const artHeight = Math.round(Math.min(440, Math.max(300, (artWidth * 9) / 16)));
  return (
    <ScrollView
      style={{ backgroundColor: back }}
      contentContainerStyle={styles.page}
      onContentSizeChange={(w) => setInside(Math.floor(w))}
      scrollEventThrottle={100}
      onScroll={({ nativeEvent: e }) => e.contentOffset.y + e.layoutMeasurement.height > e.contentSize.height - 600 && setRows((r) => (r < 2000 ? r + 40 : r))}
    >
      <Art details={details} width={artWidth} height={artHeight} back={back} />
      <View style={[styles.head, { minHeight: artHeight - 1 }]}>{details ? <Head details={details} entry={entry} next={next} /> : <HeadLoading />}</View>
      <View style={[styles.below, !side && styles.stack]}>
        {!details ? (
          <View style={{ width: main, gap: 13, paddingTop: 46, paddingLeft: 12 }}>
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} width="100%" height={50} radius="box" />
            ))}
          </View>
        ) : show.data ? (
          <Seasons
            show={show.data}
            entry={entry}
            seasons={seasons}
            n={n}
            onSeason={(s) => router.setParams({ season: String(s), episode: undefined })}
            open={asked === n ? open : null}
            next={next}
            ticks={ticks}
            width={side ? main + 12 : main + 24}
            rows={rows}
          />
        ) : (
          <View style={{ width: main, paddingLeft: 12 }}>
            <Cast cast={details.cast} width={main - 12} across={main > 700 ? 4 : 3} first={12} />
          </View>
        )}
        {details ? (
          <View style={side ? styles.aside : styles.under}>
            <Aside details={details} entry={entry} width={side ?? width - EDGE * 2} wide={!side} cast={tv} />
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

/** The picture fades into the page to the left and at its foot. A title without one shows its poster. */
function Art({ details, width, height, back }: { details: TvDetails | MovieDetails | undefined; width: number; height: number; back: string }) {
  const wide = backdrop(details?.backdropPath, 'w1280');
  const uri = wide ?? poster(details?.posterPath, 'w500');
  if (!uri) return null;
  const clear = hexAlpha(back, 0);
  if (!wide)
    return (
      <View style={[styles.art, { width: Math.round((height - 72) / 1.5), height: height - 72, right: EDGE, top: 40, borderRadius: desk.radius.menu }]}>
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      </View>
    );
  return (
    <View style={[styles.art, { width, height, right: 0, top: 0 }]} pointerEvents="none">
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" />
      <LinearGradient colors={[back, clear]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.fromLeft} />
      <LinearGradient colors={[clear, back]} style={styles.toFoot} />
    </View>
  );
}

function Head({ details, entry, next }: { details: TvDetails | MovieDetails; entry: LibraryItem | null; next: { season: number; episode: number } | null }) {
  const t = useTheme();
  const type = details.mediaType;
  const id = details.tmdbId;
  const show = type === 'tv' ? (details as TvDetails) : null;
  const { data: upNext } = useUpNext();
  const line = [...(upNext?.watching ?? []), ...(upNext?.waiting ?? [])].find((e) => e.show.tmdbId === id && show);
  const { data: positions } = useTitlePositions(type, id);
  const place = positionFor(positions, type, id, next?.season, next?.episode);
  const [whole, setWhole] = useState(false);
  const [busy, setBusy] = useState(false);
  const plan = useTonight();
  const planned = plan.find((i) => i.id === (show ? next && `tv:${id}:${next.season}:${next.episode}` : `movie:${id}`));

  const add = async (status: Status): Promise<LibraryItem | null> => {
    setBusy(true);
    try {
      const item = await addTitle({ tmdbId: id, mediaType: type, status });
      invalidateLibrary();
      return item;
    } catch (e) {
      showSnack({ message: `Couldn’t add ${details.title}. ${(e as Error).message}`, tone: 'error', ms: 5000 });
      return null;
    } finally {
      setBusy(false);
    }
  };
  const forget = (item: LibraryItem) => async () => {
    await removeItem(item).catch((e: Error) => showSnack({ message: `Couldn’t remove ${item.showName}. ${e.message}`, tone: 'error', ms: 5000 }));
    invalidateLibrary();
  };
  const keep = async (status: Status) => {
    const item = await add(status);
    if (item) showSnack({ message: `Added ${item.showName} to ${type === 'movie' && status === 'completed' ? 'Watched' : STATUS_LABEL[status]}`, undo: () => void forget(item)() });
  };
  const toTonight = async () => {
    if (planned) {
      const before = tonight.now();
      tonight.drop(planned.id);
      return showSnack({ message: `Took ${details.title} off Tonight`, undo: () => tonight.put(before) });
    }
    if (entry) return void titleActions.tonight([entry]);
    const item = await add(show ? 'watching' : 'plan_to_watch');
    if (item) void titleActions.tonight([item], forget(item));
  };
  const start = (at?: string) => play(type, id, next?.season, next?.episode, at ? { at } : undefined);
  const verb = place ? 'Resume' : 'Play';
  const pick = (what: string) => {
    if (what === 'start') return start('0');
    if (what === 'copy') return void titleActions.copyLink([{ mediaType: type, tmdbId: id }]);
    if (what === 'window' && !entry) return titleActions.window({ mediaType: type, tmdbId: id });
    if (entry) pickTitle(what, [entry]);
  };
  const long = details.overview.length > 330;
  return (
    <>
      <T s="t44" w="600" accessibilityRole="header" numberOfLines={3} style={styles.name}>
        {details.title}
      </T>
      <T c={2} style={styles.facts}>
        {titleFacts(details)}
      </T>
      <View style={styles.rating}>
        {details.rating ? (
          <>
            <Icon name="star" size={14} color={t.c.warn} filled />
            <T w="600" accessibilityLabel={`${details.rating.toFixed(1)} out of 10 on TMDB`}>
              {details.rating.toFixed(1)}
            </T>
          </>
        ) : null}
        <T c={2}>{show ? `${plural(show.numberOfSeasons, 'season')}, ${plural(show.numberOfEpisodes, 'episode')}` : details.tagline}</T>
      </View>
      {details.overview ? (
        <Tap label={whole ? 'Show less of what it’s about' : 'Show all of what it’s about'} hover={null} disabled={!long} onPress={() => setWhole(!whole)} style={styles.overview}>
          <T s="t14" numberOfLines={whole ? undefined : 5} style={styles.text}>
            {details.overview}
          </T>
        </Tap>
      ) : null}
      <View style={styles.buttons}>
        {!show || next ? <Button tall kind="main" icon="play" label={`${verb}${next ? ` ${epName(next)}` : ''}${place ? ` · ${positionLabel(place.seconds)}` : ''}`} onPress={() => start()} /> : null}
        {!show || next ? <Button tall icon={planned ? 'check' : 'plus'} label={planned ? 'In Tonight' : 'Tonight'} disabled={busy} onPress={() => void toTonight()} /> : null}
        {entry ? (
          <Button
            tall
            label={!show && entry.isWatched ? 'Watched' : STATUS_LABEL[shelfOf(entry)]}
            menu={() => moveMenu([entry])}
            onPick={(m) => void titleActions.moveTo([entry], m.split(':')[1] as Status)}
          />
        ) : (
          <Button tall label={busy ? 'Adding…' : 'Add to library'} disabled={busy} menu={() => addMenu(type)} onPick={(m) => void keep(m.split(':')[1] as Status)} />
        )}
        {!show && entry && !entry.isWatched ? <Button tall icon="check" label="Mark watched" onPress={() => void titleActions.watched([entry])} /> : null}
        {details.trailerKey ? <Button tall icon="film" label="Trailer" onPress={() => openTrailer(details.trailerKey!)} /> : null}
        <Button tall iconOnly icon="ellipsis" label="More" menuWidth={262} menu={() => pageMenu({ item: entry, next: line, started: !!place && place.seconds > 30 })} onPick={pick} />
      </View>
    </>
  );
}

function HeadLoading() {
  return (
    <View style={styles.wait}>
      <Skeleton width={320} height={42} radius="box" />
      <Skeleton width={260} height={14} radius="key" />
      <Skeleton width={480} height={84} radius="box" />
      <Skeleton width={400} height={34} radius="row" />
      <StillLoading />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { flexGrow: 1, paddingBottom: 48 },
  art: { position: 'absolute', overflow: 'hidden' },
  fromLeft: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '56%' },
  toFoot: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '49%' },
  head: { paddingLeft: EDGE, paddingRight: EDGE, paddingTop: 52, paddingBottom: 26 },
  name: { maxWidth: 620, marginBottom: 10 },
  facts: { minHeight: 18 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, maxWidth: 520 },
  overview: { maxWidth: 480, marginTop: 18 },
  text: { lineHeight: 21 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 20 },
  wait: { gap: 16 },
  below: { flexDirection: 'row', paddingLeft: 20, justifyContent: 'space-between' },
  stack: { flexDirection: 'column', justifyContent: 'flex-start', gap: 30 },
  aside: { paddingLeft: 23, paddingRight: 24, borderLeftWidth: 1, borderColor: desk.line },
  under: { paddingLeft: 12 },
});
