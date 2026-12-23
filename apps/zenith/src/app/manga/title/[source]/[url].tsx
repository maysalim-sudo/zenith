import { useDesktop } from '@/ui/desktop';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useChapters, useTitle } from '@/read/data';
import { ShelfSheet } from '@/read/features/library/ShelfSheet';
import { findChapters, orderChapters } from '@/read/features/reader/chapterNav';
import { isAdult, isBlocked } from '@/read/sources/safety';
import { SITES, siteOf } from '@/read/sources/sites';
import type { ChapterRef, SourceId } from '@/read/sources/types';
import { seenChapters, SHELVES, useLibrary } from '@/read/store/library';
import { markChaptersRead, readUpToHere, useProgress } from '@/read/store/progress';
import { setReadingSettings, useReadingSettings } from '@/read/store/settings';
import { Button, Chip, EmptyState, IconButton, Press, Row, SearchField, Sheet, Skeleton, Txt, Icon } from '@/ui/kit';
import { useTheme } from '@/ui/theme';
import { useSiteImage } from '@/read/features/titles/useSiteImage';

const isSource = (v: unknown): v is SourceId => SITES.some((s) => s.id === v);

export default function TitleScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const desktop = useDesktop();
  const params = useLocalSearchParams<{ source: string; url: string }>();
  const source: SourceId = isSource(params.source) ? params.source : 'mangaread';
  const url = String(params.url ?? '');
  const { adultTitles, chapterOrder } = useReadingSettings();
  const library = useLibrary();
  const progress = useProgress()[url];
  const [more, setMore] = useState(false);
  const [find, setFind] = useState('');
  const [shelving, setShelving] = useState(false);
  const [marking, setMarking] = useState<ChapterRef | null>(null);

  const title = useTitle(source, url);
  const genres = title.data?.genres ?? [];
  const blocked = title.data ? isBlocked(genres) : false;
  const adultHidden = title.data ? !adultTitles && isAdult(genres, source) : false;
  const chapters = useChapters(source, url, !!title.data && !blocked && !adultHidden);
  const cover = useSiteImage(title.data?.cover ?? null, siteOf(source).base + '/', !!siteOf(source).imagesViaApp);
  const saved = library.find((s) => s.url === url);
  const shown = useMemo(() => findChapters(orderChapters(chapters.data ?? [], chapterOrder), find), [chapters.data, chapterOrder, find]);
  const started = !!progress?.chapterUrl;

  // Looking at a saved title's chapters means they're no longer "new".
  useEffect(() => {
    if (saved && chapters.data) seenChapters(url, chapters.data.length);
  }, [saved, chapters.data, url]);

  // The site's list is newest first: "after" a chapter is everything before it in that list.
  const later = (c: ChapterRef) => {
    const all = chapters.data ?? [];
    return all.slice(0, all.findIndex((x) => x.url === c.url) + 1).map((x) => x.url);
  };

  const read = (c: ChapterRef) => router.push({ pathname: '/manga/chapter/[source]/[chapter]', params: { source, chapter: c.url, title: url } });

  const header = (
    <View style={{ gap: t.space.lg, paddingHorizontal: t.space.lg, paddingBottom: t.space.lg }}>
      <View style={{ flexDirection: 'row', gap: t.space.lg }}>
        <View style={{ width: 120, height: 174, borderRadius: t.radius.art, overflow: 'hidden', backgroundColor: t.c.surface2 }}>
          {cover.source && !adultHidden && !blocked ? (
            <Image source={cover.source} style={{ width: '100%', height: '100%' }} contentFit="cover" />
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
            {started && progress && chapters.data ? (
              <Button
                variant="primary"
                icon="book-outline"
                label={`Continue: ${progress.chapterName}`}
                onPress={() => read({ url: progress.chapterUrl, name: progress.chapterName, date: null })}
                style={desktop ? undefined : { flex: 1 }}
              />
            ) : chapters.data?.length ? (
              <Button variant="primary" icon="book-outline" label="Start reading" onPress={() => read(chapters.data[chapters.data.length - 1])} style={desktop ? undefined : { flex: 1 }} />
            ) : null}
            <Button
              icon={saved ? 'bookmark' : 'bookmark-outline'}
              label={saved ? (SHELVES.find((s) => s.id === saved.shelf)?.label ?? 'Saved') : 'Save'}
              accessibilityLabel={saved ? `On ${SHELVES.find((s) => s.id === saved.shelf)?.label}. Change shelf` : 'Save to a shelf'}
              onPress={() => setShelving(true)}
              disabled={!title.data || adultHidden}
            />
          </View>
          {chapters.data?.length ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
              <View style={desktop ? undefined : { flex: 1 }}>
                <SearchField value={find} onChangeText={setFind} placeholder="Find a chapter, like 1" accessibilityLabel="Find a chapter" />
              </View>
              <IconButton
                icon="swap-vertical"
                label={chapterOrder === 'newest' ? 'Newest first. Show oldest first' : 'Oldest first. Show newest first'}
                onPress={() => setReadingSettings({ chapterOrder: chapterOrder === 'newest' ? 'oldest' : 'newest' })}
              />
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );

  let body: React.ReactElement | null = null;
  if (title.isError) body = <EmptyState icon="cloud-offline-outline" title={`Couldn't reach ${siteOf(source).name}`} action={{ label: 'Try again', onPress: () => void title.refetch() }} />;
  else if (blocked) body = <EmptyState icon="eye-off-outline" title="This title can't be shown." />;
  else if (adultHidden)
    body = <EmptyState icon="eye-off-outline" title="Adult titles are off" message="Turn them on in Settings to read this one." action={{ label: 'Open Settings', onPress: () => router.navigate('/settings') }} />;
  else if (chapters.isError) body = <EmptyState icon="cloud-offline-outline" title="Couldn't load the chapters" action={{ label: 'Try again', onPress: () => void chapters.refetch() }} />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.c.page }} edges={['top']}>
      <View style={desktop ? { flex: 1, width: '100%', maxWidth: 1000, paddingHorizontal: t.space.lg } : { flex: 1 }}>
      <View style={{ paddingHorizontal: t.space.sm, paddingVertical: t.space.xs }}>
        <IconButton icon="arrow-back" label="Back" onPress={() => router.back()} />
      </View>
      <FlatList
        data={body ? [] : shown}
        keyboardShouldPersistTaps="handled"
        keyExtractor={(c) => c.url}
        ListHeaderComponent={header}
        ListEmptyComponent={
          body ??
          (chapters.isPending || find ? (
            <Txt variant="bodySmall" tone="secondary" style={{ paddingHorizontal: t.space.lg }}>
              {chapters.isPending ? 'Loading chapters…' : `No chapter matches "${find}".`}
            </Txt>
          ) : undefined)
        }
        contentContainerStyle={{ paddingBottom: insets.bottom + t.space.xxl }}
        renderItem={({ item }) => {
          const done = progress?.readChapters.includes(item.url);
          const here = progress?.chapterUrl === item.url;
          return (
            <Press onPress={() => read(item)} onLongPress={() => setMarking(item)} accessibilityHint="Long press to mark it read or unread" accessibilityRole="button" accessibilityLabel={item.name} style={{ flexDirection: 'row', alignItems: 'center', gap: t.space.md, paddingHorizontal: t.space.lg, minHeight: 52 }}>
              {done ? <Icon name="checkmark" size={t.size.icon.sm} color={t.c.textTertiary} /> : null}
              <Txt variant="body" tone={done ? 'tertiary' : 'primary'} color={here ? t.c.accent : undefined} style={desktop ? undefined : { flex: 1 }} numberOfLines={1}>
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
      </View>
      {title.data ? <ShelfSheet title={title.data} chapters={chapters.data?.length ?? 0} visible={shelving} onClose={() => setShelving(false)} /> : null}
      <Sheet visible={!!marking} onClose={() => setMarking(null)} title={marking?.name}>
        {marking ? (
          <View>
            {progress?.readChapters.includes(marking.url) ? (
              <Row title="Mark as unread" icon="ellipse-outline" onPress={() => (markChaptersRead(url, [marking.url], false), setMarking(null))} />
            ) : (
              <Row title="Mark as read" icon="checkmark" onPress={() => (markChaptersRead(url, [marking.url], true), setMarking(null))} />
            )}
            <Row
              title="I've read up to here"
              subtitle="Marks this and every chapter before it read, and picks up at the next one"
              icon="checkmark-done"
              onPress={() => (readUpToHere(url, chapters.data ?? [], marking.url, title.data), setMarking(null))}
            />
            <Row title="Mark this and all after it as unread" icon="ellipse-outline" onPress={() => (markChaptersRead(url, later(marking), false), setMarking(null))} />
          </View>
        ) : null}
      </Sheet>
    </SafeAreaView>
  );
}
