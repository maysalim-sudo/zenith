import Ionicons from '@expo/vector-icons/Ionicons';
import * as IntentLauncher from 'expo-intent-launcher';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useCalendar, useLibrary } from '@zenith/api/data/library';
import { useRecentPositions } from '@zenith/api/data/positions';
import { episodeCode, relativeDay } from '@zenith/api/lib/format';
import { positionLabel, positionShare } from '@zenith/api/lib/watchLink';
import { Poster } from '@/components/Poster';
import { PressableScale } from '@/components/PressableScale';
import { ProgressBar } from '@/components/ProgressBar';
import { SectionHeader } from '@/components/Headers';
import { Text } from '@/components/Text';
import { Cover, COVER_WIDTH } from '@/read/features/titles/Cover';
import { canShow } from '@/read/sources/safety';
import { stillReading, useLibrary as useMangaLibrary } from '@/read/store/library';
import { continueReading, useProgress } from '@/read/store/progress';
import { useReadingSettings } from '@/read/store/settings';
import { toast } from '@/store/toast';
import { makeStyles, useTheme } from '@/ui/theme';
import { play } from '@/watch/nav';
import { continueItems, thisWeek, type ContinueItem } from './continue';

const MUSIC_APP = 'app.zenith.music';

/** Home's rows above Up Next: Continue (shows, movies and manga), New this week, Zenith Music. */
export function HomeRows() {
  const styles = useStyles();
  return (
    <View style={styles.wrap}>
      <ContinueRow />
      <NewThisWeek />
      {Platform.OS === 'android' ? <MusicTile /> : null}
    </View>
  );
}

function ContinueRow() {
  const t = useTheme();
  const styles = useStyles();
  const positions = useRecentPositions();
  const library = useLibrary();
  const progress = useProgress();
  const mangaLibrary = useMangaLibrary();
  const { adultTitles } = useReadingSettings();
  const items = useMemo(
    () =>
      continueItems(
        positions.data ?? [],
        library.data ?? [],
        stillReading(continueReading(progress), mangaLibrary).filter((e) => canShow(e.title, adultTitles))
      ),
    [positions.data, library.data, progress, mangaLibrary, adultTitles]
  );
  if (!items.length) return null;
  return (
    <View>
      <View style={styles.head}>
        <SectionHeader title="Continue" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {items.map((item) =>
          item.kind === 'read' ? (
            <Cover key={item.key} title={item.title} caption={item.chapterName} />
          ) : (
            <WatchCard key={item.key} item={item} />
          )
        )}
      </ScrollView>
      <View style={{ height: t.space.sm }} />
    </View>
  );
}

function WatchCard({ item }: { item: Extract<ContinueItem, { kind: 'watch' }> }) {
  const t = useTheme();
  const code = item.mediaType === 'tv' && item.season != null && item.episode != null ? episodeCode(item.season, item.episode) : null;
  return (
    <PressableScale
      onPress={() => play(item.mediaType, item.tmdbId, item.season, item.episode)}
      accessibilityRole="button"
      accessibilityLabel={`Resume ${item.title}${code ? ` ${code}` : ''}, ${positionLabel(item.seconds)}`}
      style={{ width: COVER_WIDTH, gap: t.space.xs }}
    >
      <Poster path={item.posterPath} title={item.title} width={COVER_WIDTH} size="w185" />
      <ProgressBar value={positionShare(item.seconds, item.duration)} height={3} tone="teal" />
      <Text variant="caption" numberOfLines={1}>
        {item.title}
      </Text>
      <Text variant="caption" tone="muted" numberOfLines={1}>
        {code ? `${code} · ` : ''}
        {positionLabel(item.seconds)}
      </Text>
    </PressableScale>
  );
}

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function NewThisWeek() {
  const t = useTheme();
  const styles = useStyles();
  const calendar = useCalendar();
  const episodes = useMemo(() => thisWeek(calendar.data?.episodes ?? [], localToday()), [calendar.data]);
  if (!episodes.length) return null;
  return (
    <View>
      <View style={styles.head}>
        <SectionHeader title="New this week" count={episodes.length} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {episodes.map((e) => (
          <PressableScale
            key={`${e.tmdbId}-${e.season}-${e.episode}`}
            onPress={() => router.push({ pathname: '/title/[type]/[id]', params: { type: 'tv', id: String(e.tmdbId) } })}
            accessibilityRole="button"
            accessibilityLabel={`${e.showName} ${episodeCode(e.season, e.episode)}, ${relativeDay(e.airDate)}`}
            style={{ width: COVER_WIDTH, gap: t.space.xs }}
          >
            <Poster path={e.posterPath} title={e.showName} width={COVER_WIDTH} size="w185" />
            <Text variant="caption" numberOfLines={1}>
              {e.showName}
            </Text>
            <Text variant="caption" tone="teal" numberOfLines={1}>
              {episodeCode(e.season, e.episode)}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {relativeDay(e.airDate)}
            </Text>
          </PressableScale>
        ))}
      </ScrollView>
      <View style={{ height: t.space.sm }} />
    </View>
  );
}

/** Opens Zenith Music by its app id (it has no link of its own); says so when it isn't installed. */
async function openMusic() {
  try {
    // Its launch entry, as the home screen opens it (it has several launcher icons).
    IntentLauncher.openApplication(MUSIC_APP);
  } catch {
    toast.show("Zenith Music isn't on this phone.");
  }
}

function MusicTile() {
  const t = useTheme();
  const styles = useStyles();
  return (
    <PressableScale onPress={() => void openMusic()} accessibilityRole="button" accessibilityLabel="Open Zenith Music" style={styles.music}>
      <View style={styles.musicIcon}>
        <Ionicons name="musical-notes" size={t.size.icon.md} color={t.c.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">Zenith Music</Text>
        <Text variant="caption" tone="muted">
          Your music, in its own app
        </Text>
      </View>
      <Ionicons name="arrow-up-outline" size={t.size.icon.md} color={t.c.accent} style={{ transform: [{ rotate: '45deg' }] }} />
    </PressableScale>
  );
}

const useStyles = makeStyles((t) =>
  StyleSheet.create({
    // Home's list is padded at the sides; the rows scroll from edge to edge.
    wrap: { gap: t.space.md, marginBottom: t.space.lg, marginHorizontal: -t.space.lg },
    head: { paddingHorizontal: t.space.lg },
    row: { gap: t.space.md, paddingHorizontal: t.space.lg },
    music: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.md,
      marginHorizontal: t.space.lg,
      padding: t.space.md,
      borderRadius: t.radius.card,
      backgroundColor: t.c.surface1,
    },
    musicIcon: { width: 40, height: 40, borderRadius: t.radius.pill, backgroundColor: t.c.accentSoft, alignItems: 'center', justifyContent: 'center' },
  })
);
