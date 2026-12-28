import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useCalendar } from '@zenith/api/data/library';
import { poster, relativeDay } from '@zenith/api/lib/format';
import type { CalendarEpisode } from '@zenith/api/lib/types';
import { localToday, thisWeek } from '@/home/continue';
import { useSiteImage } from '@/read/features/titles/useSiteImage';
import { canShow } from '@/read/sources/safety';
import { siteOf } from '@/read/sources/sites';
import type { TitleRef } from '@/read/sources/types';
import { stillReading, useLibrary as useMangaLibrary } from '@/read/store/library';
import { continueReading, useProgress } from '@/read/store/progress';
import { useReadingSettings } from '@/read/store/settings';
import { useTheme } from '@/ui/theme';
import { desk } from '@/ui/theme/desktop';
import { openTitle } from '@/watch/nav';
import { epName } from '../library/view';
import { Button } from '../parts/Button';
import { T } from '../parts/T';
import { Tap } from '../parts/Tap';
import { go } from '../shell/go';

const NEW = 3;
const COVER = 112;
const GAP = 10;

interface Reading {
  title: TitleRef;
  chapterName: string;
}

/** What the right column has to show; null when that's nothing. */
export function useAside(): { episodes: CalendarEpisode[]; reading: Reading[] } | null {
  const calendar = useCalendar();
  const progress = useProgress();
  const library = useMangaLibrary();
  const { adultTitles } = useReadingSettings();
  const episodes = useMemo(() => thisWeek(calendar.data?.episodes ?? [], localToday()), [calendar.data]);
  const reading = useMemo(() => stillReading(continueReading(progress), library).filter((e) => canShow(e.title, adultTitles)), [progress, library, adultTitles]);
  return episodes.length || reading.length ? { episodes, reading } : null;
}

export function Aside({ episodes, reading, width }: { episodes: CalendarEpisode[]; reading: Reading[]; width: number }) {
  const across = Math.floor((width + GAP) / (COVER + GAP));
  const cover = (width - GAP * (across - 1)) / across;
  return (
    <View style={[styles.aside, { width: width + 24 + 8 }]}>
      {episodes.length ? (
        <View>
          <View style={styles.head}>
            <T s="t16" w="600" accessibilityRole="header" style={styles.grow}>
              New this week
            </T>
            <Button label="Open calendar" kind="quiet" onPress={() => go.to('/upcoming')} style={styles.link} />
          </View>
          {episodes.slice(0, NEW).map((e) => (
            <Episode key={`${e.tmdbId}-${e.season}-${e.episode}`} e={e} />
          ))}
        </View>
      ) : null}
      {reading.length ? (
        <View>
          <View style={styles.head}>
            <T s="t16" w="600" accessibilityRole="header">
              Keep reading
            </T>
          </View>
          <View style={styles.covers}>
            {reading.slice(0, across).map((r) => (
              <Cover key={r.title.url} {...r} width={cover} />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function Episode({ e }: { e: CalendarEpisode }) {
  const t = useTheme();
  const uri = poster(e.posterPath, 'w185');
  const day = relativeDay(e.airDate);
  return (
    <Tap label={`${e.showName} ${epName(e)}, ${day}`} onPress={() => openTitle('tv', e.tmdbId)} style={styles.row}>
      <View style={[styles.small, { backgroundColor: t.c.surface3 }]}>{uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>
      <View style={styles.words}>
        <T w="500" numberOfLines={1}>
          {e.showName}
        </T>
        <T s="t12" c={2}>
          {epName(e)}
        </T>
      </View>
      <T s="t12" c={2}>
        {day}
      </T>
    </Tap>
  );
}

function Cover({ title, chapterName, width }: Reading & { width: number }) {
  const t = useTheme();
  const site = siteOf(title.source);
  const picture = useSiteImage(title.cover, `${site.base}/`, !!site.imagesViaApp);
  const line = chapterName.replace(/^chapter\s+/i, 'Ch. ');
  return (
    <Tap label={`${title.name}, ${line}`} hover={null} onPress={() => router.push({ pathname: '/manga/title/[source]/[url]', params: { source: title.source, url: title.url } })} style={{ width }}>
      {({ hovered }) => (
        <>
          <View style={[styles.cover, { height: Math.round(width * 1.41), backgroundColor: t.c.surface3 }]}>
            {picture.source ? <Image source={picture.source} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={title.url} /> : null}
            {hovered ? <View style={[StyleSheet.absoluteFill, { backgroundColor: desk.hover }]} /> : null}
          </View>
          <T w="500" numberOfLines={1} style={styles.name}>
            {title.name}
          </T>
          <T s="t12" c={2} numberOfLines={1}>
            {line}
          </T>
        </>
      )}
    </Tap>
  );
}

const styles = StyleSheet.create({
  aside: { borderLeftWidth: 1, borderColor: desk.line, paddingLeft: 24, paddingRight: 7, gap: 28 },
  head: { height: 30, flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  grow: { flex: 1 },
  link: { marginRight: -12 },
  row: { height: 48, marginBottom: 4, marginHorizontal: -8, paddingHorizontal: 8, borderRadius: desk.radius.box, flexDirection: 'row', alignItems: 'center', gap: 13 },
  small: { width: 29, height: 43, borderRadius: desk.radius.key, overflow: 'hidden' },
  words: { flex: 1, minWidth: 0 },
  covers: { flexDirection: 'row', gap: GAP },
  cover: { borderRadius: desk.radius.poster, overflow: 'hidden' },
  name: { marginTop: 8 },
});
