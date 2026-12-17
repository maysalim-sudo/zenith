import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, ChevronLeft, ChevronRight, WifiOff } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View, useWindowDimensions, type FlatListProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useChapters, usePages, useTitle } from '@/data';
import { neighbours } from '@/features/reader/chapterNav';
import { PageImage } from '@/features/reader/PageImage';
import { SITES, siteOf } from '@/sources/sites';
import type { ChapterRef, SourceId } from '@/sources/types';
import { getProgress, savePage, saveRead } from '@/store/progress';
import { useSettings } from '@/store/settings';
import { EmptyState, IconButton, Txt } from '@/ui/kit';
import { useTheme } from '@/ui/theme';

const isSource = (v: unknown): v is SourceId => SITES.some((s) => s.id === v);

/** A chapter, drawn by the app: the site's page and its ads never load. */
export default function ReadScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ source: string; chapter: string; title: string }>();
  const source: SourceId = isSource(params.source) ? params.source : 'mangaread';
  const chapterUrl = String(params.chapter ?? '');
  const titleUrl = String(params.title ?? '');
  const { mangaMode, pagesDirection } = useSettings();
  const pages = usePages(source, chapterUrl);
  const chapters = useChapters(source, titleUrl);
  const title = useTitle(source, titleUrl);
  const [bar, setBar] = useState(true);
  const [page, setPage] = useState(0);
  const list = useRef<FlatList<string>>(null);
  const referer = siteOf(source).base + '/';

  const chapter: ChapterRef = useMemo(
    () => chapters.data?.find((c) => c.url === chapterUrl) ?? { url: chapterUrl, name: 'Chapter', date: null },
    [chapters.data, chapterUrl]
  );
  const { prev, next } = neighbours(chapters.data ?? [], chapterUrl);
  const paged = mangaMode === 'pages';

  // Back where you stopped, when it's this chapter.
  const resumeAt = useMemo(() => {
    const p = getProgress()[titleUrl];
    return p && p.chapterUrl === chapterUrl ? p.page : 0;
  }, [titleUrl, chapterUrl]);
  useEffect(() => {
    if (!pages.data?.length || resumeAt <= 0) return;
    const index = Math.min(resumeAt, pages.data.length - 1);
    requestAnimationFrame(() => list.current?.scrollToIndex({ index, animated: false }));
  }, [pages.data, resumeAt]);

  const total = pages.data?.length ?? 0;
  const onViewable = useRef(({ viewableItems }: Parameters<NonNullable<FlatListProps<string>['onViewableItemsChanged']>>[0]) => {
    const first = viewableItems[0]?.index;
    if (typeof first === 'number') setPage(first);
  }).current;

  useEffect(() => {
    if (!total || !titleUrl) return;
    savePage(titleUrl, chapter, page, title.data);
    if (page >= total - 1) saveRead(titleUrl, chapter.url);
  }, [page, total, titleUrl, chapter, title.data]);

  const go = (c: ChapterRef | null) => c && router.replace({ pathname: '/read/[source]/[chapter]', params: { source, chapter: c.url, title: titleUrl } });

  if (pages.isError)
    return (
      <View style={{ flex: 1, backgroundColor: t.c.page, paddingTop: insets.top }}>
        <IconButton icon={ArrowLeft} label="Back" onPress={() => router.back()} />
        <EmptyState icon={WifiOff} title="Couldn't load this chapter" action={{ label: 'Try again', onPress: () => void pages.refetch() }} />
      </View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {pages.isPending ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={t.c.accent} />
        </View>
      ) : (
        <FlatList
          ref={list}
          data={pages.data}
          keyExtractor={(u) => u}
          horizontal={paged}
          pagingEnabled={paged}
          inverted={paged && pagesDirection === 'rtl'}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          windowSize={7}
          initialNumToRender={3}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
          getItemLayout={paged ? (_, index) => ({ length: width, offset: width * index, index }) : undefined}
          onScrollToIndexFailed={(info) => list.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false })}
          renderItem={({ item, index }) => (
            <Pressable onPress={() => setBar((b) => !b)} accessibilityRole="button" accessibilityLabel="Show or hide the reading bar">
              <PageImage uri={item} referer={referer} width={width} fixedHeight={paged ? height : undefined} index={index} />
            </Pressable>
          )}
          ListFooterComponent={
            !paged && next ? (
              <Pressable onPress={() => go(next)} style={{ padding: t.space.xxl, alignItems: 'center' }} accessibilityRole="button">
                <Txt variant="rowTitle" color={t.c.accent}>
                  Next: {next.name}
                </Txt>
              </Pressable>
            ) : undefined
          }
        />
      )}
      {bar ? (
        <>
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: insets.top, paddingHorizontal: t.space.sm, paddingBottom: t.space.sm, backgroundColor: t.c.scrim, flexDirection: 'row', alignItems: 'center', gap: t.space.sm }}>
            <IconButton icon={ArrowLeft} label="Back" onPress={() => router.back()} />
            <Txt variant="rowTitle" numberOfLines={1} style={{ flex: 1 }}>
              {chapter.name}
            </Txt>
          </View>
          <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, paddingBottom: insets.bottom + t.space.sm, paddingTop: t.space.sm, paddingHorizontal: t.space.lg, backgroundColor: t.c.scrim, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <IconButton icon={ChevronLeft} label={prev ? `Previous: ${prev.name}` : 'No previous chapter'} onPress={() => go(prev)} disabled={!prev} />
            <Txt variant="meta" tone="secondary">
              {total ? `${Math.min(page + 1, total)} / ${total}` : ''}
            </Txt>
            <IconButton icon={ChevronRight} label={next ? `Next: ${next.name}` : 'No next chapter'} onPress={() => go(next)} disabled={!next} />
          </View>
        </>
      ) : null}
    </View>
  );
}
