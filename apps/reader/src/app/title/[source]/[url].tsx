import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Bookmark, BookmarkCheck, BookOpen, ShieldOff, WifiOff } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useChapters, useTitle } from '@/data';
import { isAdult, isBlocked } from '@/sources/safety';
import { SITES, siteOf } from '@/sources/sites';
import type { ChapterRef, SourceId } from '@/sources/types';
import { removeTitle, saveTitle, seenChapters, useLibrary } from '@/store/library';
import { useProgress } from '@/store/progress';
import { useSettings } from '@/store/settings';
import { Button, Chip, EmptyState, IconButton, Press, Skeleton, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

const isSource = (v: unknown): v is SourceId => SITES.some((s) => s.id === v);

export default function TitleScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ source: string; url: string }>();
  const source: SourceId = isSource(params.source) ? params.source : 'mangaread';
  const url = String(params.url ?? '');
  const { adultTitles } = useSettings();
  const library = useLibrary();
  const progress = useProgress()[url];
  const [more, setMore] = useState(false);

  const title = useTitle(source, url);
  const genres = title.data?.genres ?? [];
  const blocked = title.data ? isBlocked(genres) : false;
  const adultHidden = title.data ? !adultTitles && isAdult(genres, source) : false;
  const chapters = useChapters(source, url, !!title.data && !blocked && !adultHidden);
  const saved = library.some((s) => s.url === url);

  // Looking at a saved title's chapters means they're no longer "new".
  useEffect(() => {
    if (saved && chapters.data) seenChapters(url, chapters.data.length);
  }, [saved, chapters.data, url]);

  const read = (c: ChapterRef) => router.push({ pathname: '/read/[source]/[chapter]', params: { source, chapter: c.url, title: url } });

  const header = (
    <View style={{ gap: t.space.lg, paddingHorizontal: t.space.lg, paddingBottom: t.space.lg }}>
      <View style={{ flexDirection: 'row', gap: t.space.lg }}>
        <View style={{ width: 120, height: 174, borderRadius: t.radius.art, overflow: 'hidden', backgroundColor: t.c.surface2 }}>
          {title.data?.cover && !adultHidden && !blocked ? (
            <Image source={{ uri: title.data.cover, headers: { Referer: siteOf(source).base + '/' } }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
          ) : null}
        </View>
        <View style={{ flex: 1, gap: t.space.sm, justifyContent: 'flex-end' }}>
          {title.data ? (
            <Txt variant="sectionTitle" numberOfLines={4}>
              {title.data.name}
            </Txt>
          ) : (
            <Skeleton width="90%" height={28} />
          )}
          <Txt variant="meta" tone="secondary">
            {siteOf(source).name}
            {chapters.data ? ` · ${chapters.data.length} chapters` : ''}
          </Txt>
        </View>
      </View>
      {title.data && !blocked && !adultHidden ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.space.sm }}>
            {genres.map((g) => (
              <Chip key={g} label={g} />
            ))}
          </View>
          {title.data.description ? (
            <Press onPress={() => setMore((m) => !m)} accessibilityRole="button" accessibilityLabel={more ? 'Show less' : 'Show the whole description'}>
              <Txt variant="bodySmall" tone="secondary" numberOfLines={more ? undefined : 4}>
                {title.data.description}
              </Txt>
            </Press>
          ) : null}
          <View style={{ flexDirection: 'row', gap: t.space.md }}>
            {progress && chapters.data ? (
              <Button
                variant="primary"
                icon={BookOpen}
                label={`Continue: ${progress.chapterName}`}
                onPress={() => read({ url: progress.chapterUrl, name: progress.chapterName, date: null })}
                style={{ flex: 1 }}
              />
            ) : chapters.data?.length ? (
              <Button variant="primary" icon={BookOpen} label="Start reading" onPress={() => read(chapters.data[chapters.data.length - 1])} style={{ flex: 1 }} />
            ) : null}
            <Button
              icon={saved ? BookmarkCheck : Bookmark}
              label={saved ? 'Saved' : 'Save'}
              onPress={() => (saved ? removeTitle(url) : title.data && saveTitle(title.data, chapters.data?.length ?? 0))}
              disabled={!title.data || adultHidden}
            />
          </View>
        </>
      ) : null}
    </View>
  );

  let body: React.ReactElement | null = null;
  if (title.isError) body = <EmptyState icon={WifiOff} title={`Couldn't reach ${siteOf(source).name}`} action={{ label: 'Try again', onPress: () => void title.refetch() }} />;
  else if (blocked) body = <EmptyState icon={ShieldOff} title="This title can't be shown." />;
  else if (adultHidden)
    body = <EmptyState icon={ShieldOff} title="Adult titles are off" message="Turn them on in Settings to read this one." action={{ label: 'Open Settings', onPress: () => router.navigate('/settings') }} />;
  else if (chapters.isError) body = <EmptyState icon={WifiOff} title="Couldn't load the chapters" action={{ label: 'Try again', onPress: () => void chapters.refetch() }} />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.c.page }} edges={['top']}>
      <View style={{ paddingHorizontal: t.space.sm, paddingVertical: t.space.xs }}>
        <IconButton icon={ArrowLeft} label="Back" onPress={() => router.back()} />
      </View>
      <FlatList
        data={body ? [] : (chapters.data ?? [])}
        keyExtractor={(c) => c.url}
        ListHeaderComponent={header}
        ListEmptyComponent={body ?? (chapters.isPending ? <Txt variant="bodySmall" tone="secondary" style={{ paddingHorizontal: t.space.lg }}>Loading chapters…</Txt> : undefined)}
        contentContainerStyle={{ paddingBottom: insets.bottom + t.space.xxl }}
        renderItem={({ item }) => {
          const done = progress?.readChapters.includes(item.url);
          const here = progress?.chapterUrl === item.url;
          return (
            <Press onPress={() => read(item)} accessibilityRole="button" accessibilityLabel={item.name} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md, paddingHorizontal: t.space.lg, minHeight: 52 }}>
              <Txt variant="body" tone={done ? 'tertiary' : 'primary'} color={here ? t.c.accent : undefined} style={{ flex: 1 }} numberOfLines={1}>
                {item.name}
              </Txt>
              {item.date ? (
                <Txt variant="caption" tone="tertiary">
                  {item.date}
                </Txt>
              ) : null}
            </Press>
          );
        }}
      />
    </SafeAreaView>
  );
}
